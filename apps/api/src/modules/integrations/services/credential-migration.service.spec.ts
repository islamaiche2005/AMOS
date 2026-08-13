import { CredentialMigrationService } from './credential-migration.service';
import { CredentialValueClassification as C } from './credential-crypto.service';

describe('CredentialMigrationService', () => {
  const localUrl = 'postgresql://user:password@localhost:5432/amos_dev?schema=public';

  function harness(rows: any[], actualDatasource: string | null = localUrl) {
    const prisma: any = {
      getConfiguredDatasourceUrl: jest.fn().mockReturnValue(actualDatasource ?? undefined),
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

  it('accepts the authoritative local Prisma datasource', async () => {
    const h = harness([]);
    await expect(h.service.run({ databaseUrl: localUrl, dryRun: true })).resolves.toMatchObject({ rowsScanned: 0 });
    expect(h.prisma.getConfiguredDatasourceUrl).toHaveBeenCalled();
  });

  it('rejects a remote authoritative Prisma datasource even when the caller claims local', async () => {
    const h = harness([], 'postgresql://user:password@db.example.com:5432/amos_dev');
    await expect(h.service.run({ databaseUrl: localUrl, dryRun: true })).rejects.toThrow(
      'Credential migration is restricted to localhost:5432/amos_dev',
    );
    expect(h.prisma.integrationCredential.findMany).not.toHaveBeenCalled();
  });

  it('rejects a non-public authoritative local schema', async () => {
    const h = harness([], 'postgresql://user:password@localhost:5432/amos_dev?schema=other');
    await expect(h.service.run({ databaseUrl: localUrl, dryRun: true })).rejects.toThrow(
      'Credential migration is restricted to localhost:5432/amos_dev',
    );
    expect(h.prisma.integrationCredential.findMany).not.toHaveBeenCalled();
  });

  it('fails closed when claimed and configured database targets differ', async () => {
    const h = harness([]);
    await expect(h.service.run({
      databaseUrl: 'postgresql://user:password@localhost:5432/not_amos_dev',
      dryRun: true,
    })).rejects.toThrow('Database target confirmation does not match configured datasource');
    expect(h.prisma.integrationCredential.findMany).not.toHaveBeenCalled();
  });

  it('fails closed when claimed and configured schemas differ', async () => {
    const h = harness([]);
    await expect(h.service.run({
      databaseUrl: 'postgresql://user:password@localhost:5432/amos_dev?schema=other',
      dryRun: true,
    })).rejects.toThrow('Database target confirmation does not match configured datasource');
    expect(h.prisma.integrationCredential.findMany).not.toHaveBeenCalled();
  });

  it.each([null, 'not-a-url', 'mysql://localhost:5432/amos_dev'])(
    'rejects missing or malformed configured datasource %p',
    async (actualDatasource) => {
      const h = harness([], actualDatasource as any);
      await expect(h.service.run({ databaseUrl: localUrl, dryRun: true })).rejects.toBeInstanceOf(Error);
      expect(h.prisma.integrationCredential.findMany).not.toHaveBeenCalled();
    },
  );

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
