import { NotFoundException } from '@nestjs/common';
import { CredentialManager } from './credential-manager.service';

const stored = (overrides: any = {}) => ({
  id: 'credential-1', tenantId: 'tenant-1', connectorId: 'connector-1', accountId: 'account-1',
  accountName: 'Account', accessToken: 'cipher-access', refreshToken: 'cipher-refresh',
  expiresAt: null, scopes: 'read', metadata: {}, createdAt: new Date(), updatedAt: new Date(), ...overrides,
});

describe('CredentialManager', () => {
  function harness() {
    const tx: any = {
      integrationCredential: {
        findFirst: jest.fn().mockResolvedValue(stored()),
        update: jest.fn().mockResolvedValue(stored()),
        delete: jest.fn().mockResolvedValue(stored()),
      },
    };
    const prisma: any = {
      integrationConnector: { upsert: jest.fn().mockResolvedValue({ id: 'connector-1' }) },
      integrationCredential: {
        create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve(stored(data))),
        findMany: jest.fn().mockResolvedValue([stored()]),
        findFirst: jest.fn().mockResolvedValue(stored()),
      },
      $transaction: jest.fn((fn: any) => fn(tx)),
    };
    const crypto: any = {
      protect: jest.fn((value: string) => `cipher:${value}`),
      revealForConnectorUse: jest.fn((value: string) => value.replace('cipher-', 'plain-')),
    };
    return { service: new CredentialManager(prisma, crypto), prisma, tx, crypto };
  }

  it('encrypts new access and refresh tokens before Prisma and returns safe metadata only', async () => {
    const h = harness();
    const result = await h.service.saveCredential({
      tenantId: 'tenant-1', connectorId: 'meta', accessToken: 'plain-access', refreshToken: 'plain-refresh',
    });
    const data = h.prisma.integrationCredential.create.mock.calls[0][0].data;
    expect(data.accessToken).toBe('cipher:plain-access');
    expect(data.refreshToken).toBe('cipher:plain-refresh');
    expect(JSON.stringify(result)).not.toMatch(/plain-access|plain-refresh|cipher:plain/);
  });

  it('uses tenant-scoped reads and decrypts only into the narrow connector credential', async () => {
    const h = harness();
    const result = await h.service.getCredentialForUse('tenant-1', 'credential-1');
    expect(h.prisma.integrationCredential.findFirst).toHaveBeenCalledWith({
      where: { id: 'credential-1', tenantId: 'tenant-1', connector: { tenantId: 'tenant-1' } },
    });
    expect(result.accessToken).toBe('plain-access');
  });

  it('rejects cross-tenant reads, updates, and deletes', async () => {
    const h = harness();
    h.prisma.integrationCredential.findFirst.mockResolvedValue(null);
    await expect(h.service.getCredentialForUse('other', 'credential-1')).rejects.toBeInstanceOf(NotFoundException);
    h.tx.integrationCredential.findFirst.mockResolvedValue(null);
    await expect(h.service.updateCredential('other', 'credential-1', { accessToken: 'new' })).rejects.toBeInstanceOf(NotFoundException);
    await expect(h.service.deleteCredential('other', 'credential-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('encrypts refreshed tokens before a tenant-scoped persistence operation', async () => {
    const h = harness();
    const connector: any = { refreshToken: jest.fn().mockResolvedValue({ accessToken: 'fresh-access', refreshToken: 'fresh-refresh' }) };
    await h.service.refreshCredential('tenant-1', 'credential-1', connector);
    const updateData = h.tx.integrationCredential.update.mock.calls[0][0].data;
    expect(updateData.accessToken).toBe('cipher:fresh-access');
    expect(updateData.refreshToken).toBe('cipher:fresh-refresh');
    expect(h.tx.integrationCredential.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-1' }) }));
  });

  it('performs tenant-scoped deletion after ownership verification', async () => {
    const h = harness();
    await h.service.deleteCredential('tenant-1', 'credential-1');
    expect(h.tx.integrationCredential.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-1' }) }));
    expect(h.tx.integrationCredential.delete).toHaveBeenCalledWith({ where: { id: 'credential-1' } });
  });
});
