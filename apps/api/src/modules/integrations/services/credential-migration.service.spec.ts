import { CredentialMigrationService } from './credential-migration.service';
import { CredentialValueClassification as C } from './credential-crypto.service';

describe('CredentialMigrationService', () => {
  const localUrl = 'postgresql://user:password@localhost:5432/amos_dev?schema=public';

  function harness(rows: any[]) {
    const prisma: any = {
      integrationCredential: {
        findMany: jest.fn().mockResolvedValueOnce(rows).mockResolvedValueOnce([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ accessToken: 'cipher:verified', refreshToken: null }),
      },
    };
    const crypto: any = {
      classify: jest.fn((value: string) => value.startsWith('cipher') ? C.ENCRYPTED : value.startsWith('v1:bad') ? C.MALFORMED_ENCRYPTED : C.PLAINTEXT),
      protect: jest.fn((value: string) => `cipher:${value}`),
    };
    return { service: new CredentialMigrationService(prisma, crypto), prisma };
  }

  it('dry-runs bounded classification without writes or secret-bearing output', async () => {
    const h = harness([{ id: '1', tenantId: 't1', accessToken: 'legacy-secret', refreshToken: 'cipher:existing' }]);
    const result = await h.service.run({ databaseUrl: localUrl, dryRun: true, batchSize: 10 });
    expect(result).toMatchObject({ rowsScanned: 1, plaintextValues: 1, encryptedValues: 1, migratedRows: 0 });
    expect(h.prisma.integrationCredential.updateMany).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain('legacy-secret');
  });

  it('classifies malformed ciphertext safely and skips it', async () => {
    const h = harness([{ id: '1', tenantId: 't1', accessToken: 'v1:bad', refreshToken: null }]);
    const result = await h.service.run({ databaseUrl: localUrl, dryRun: true });
    expect(result).toMatchObject({ malformedValues: 1, failedRows: 1 });
  });

  it('is idempotent for already encrypted rows', async () => {
    const h = harness([{ id: '1', tenantId: 't1', accessToken: 'cipher:existing', refreshToken: null }]);
    const result = await h.service.run({ databaseUrl: localUrl, dryRun: false, allowWrite: true });
    expect(result.migratedRows).toBe(0);
    expect(h.prisma.integrationCredential.updateMany).not.toHaveBeenCalled();
  });

  it('migrates plaintext in a tenant-scoped write and verifies persisted ciphertext', async () => {
    const h = harness([{ id: '1', tenantId: 't1', accessToken: 'legacy', refreshToken: null }]);
    const result = await h.service.run({ databaseUrl: localUrl, dryRun: false, allowWrite: true });
    expect(h.prisma.integrationCredential.updateMany).toHaveBeenCalledWith({
      where: { id: '1', tenantId: 't1' },
      data: { accessToken: 'cipher:legacy', refreshToken: null },
    });
    expect(h.prisma.integrationCredential.findFirst).toHaveBeenCalledWith({
      where: { id: '1', tenantId: 't1' },
      select: { accessToken: true, refreshToken: true },
    });
    expect(result.migratedRows).toBe(1);
  });
});
