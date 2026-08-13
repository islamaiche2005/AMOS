import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AppHealthStatus, AppInstallationStatus } from '@prisma/client';
import { AppRuntimeService } from './app-runtime.service';

const scope = { tenantId: 'tenant-1' };
const storeScope = { tenantId: 'tenant-1', storeId: 'store-1' };

function installation(overrides: any = {}) {
  return {
    id: 'installation-1', tenantId: 'tenant-1', storeId: null, appDefinitionId: 'definition-1',
    version: '1.0.0', status: AppInstallationStatus.PENDING_CONFIGURATION,
    health: AppHealthStatus.UNKNOWN, configuration: null, installedAt: new Date(),
    uninstalledAt: null, createdAt: new Date(), updatedAt: new Date(), ...overrides,
  };
}

function harness() {
  const tx: any = {
    store: { findFirst: jest.fn().mockResolvedValue({ id: 'store-1' }) },
    appDefinition: { findFirst: jest.fn().mockResolvedValue({ id: 'definition-1', isActive: true }), create: jest.fn() },
    appInstallation: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve(installation(data))),
      update: jest.fn().mockImplementation(({ data }: any) => Promise.resolve(installation(data))),
    },
    appPermissionGrant: {
      upsert: jest.fn().mockResolvedValue({ permission: 'orders.read', revokedAt: null }),
      update: jest.fn().mockResolvedValue({ permission: 'orders.read', revokedAt: new Date() }),
    },
    appEventSubscription: {
      upsert: jest.fn().mockResolvedValue({ eventType: 'order.confirmation.changed.v1', enabled: true }),
      delete: jest.fn().mockResolvedValue(undefined),
    },
    appSecretReference: {
      upsert: jest.fn().mockResolvedValue({ id: 'secret-1', installationId: 'installation-1', key: 'token', rotatedAt: null, encryptedValue: 'v1:cipher' }),
      findUnique: jest.fn().mockResolvedValue({ encryptedValue: 'v1:cipher' }),
      delete: jest.fn().mockResolvedValue(undefined),
    },
  };
  const prisma: any = { $transaction: jest.fn((callback: any) => callback(tx)), appDefinition: tx.appDefinition,
    appInstallation: tx.appInstallation, appEventSubscription: tx.appEventSubscription };
  const encryption: any = { encrypt: jest.fn().mockReturnValue('v1:cipher'), decrypt: jest.fn().mockReturnValue('plain-secret') };
  return { service: new AppRuntimeService(prisma, encryption), prisma, tx, encryption };
}

describe('AppRuntimeService', () => {
  it('installs tenant and store scoped apps and rejects duplicate active scopes', async () => {
    const h = harness();
    await expect(h.service.install(scope, 'definition-1', '1.0.0')).resolves.toMatchObject({ tenantId: 'tenant-1', storeId: null });
    await expect(h.service.install(storeScope, 'definition-1', '1.0.0')).resolves.toMatchObject({ storeId: 'store-1' });
    h.tx.appInstallation.findFirst.mockResolvedValue({ id: 'active' });
    await expect(h.service.install(scope, 'definition-1', '1.0.0')).rejects.toBeInstanceOf(ConflictException);
    await expect(h.service.install(storeScope, 'definition-1', '1.0.0')).rejects.toBeInstanceOf(ConflictException);
    expect(h.prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      { isolationLevel: 'Serializable' },
    );
  });

  it('maps a database serialization conflict to deterministic install conflict', async () => {
    const h = harness();
    h.prisma.$transaction.mockRejectedValue(Object.assign(new Error('serialization conflict'), { code: 'P2034' }));
    await expect(h.service.install(scope, 'definition-1', '1.0.0')).rejects.toBeInstanceOf(ConflictException);
  });

  it('retains uninstall history and permits reinstall', async () => {
    const h = harness();
    h.tx.appInstallation.findFirst.mockResolvedValueOnce(installation()).mockResolvedValueOnce(null);
    await expect(h.service.uninstall(scope, 'installation-1')).resolves.toMatchObject({ status: AppInstallationStatus.UNINSTALLED });
    await expect(h.service.install(scope, 'definition-1', '1.0.0')).resolves.toBeDefined();
    expect(h.tx.appInstallation.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: AppInstallationStatus.UNINSTALLED }) }));
  });

  it('enforces tenant/store ownership and lifecycle transitions', async () => {
    const h = harness();
    h.tx.appInstallation.findFirst.mockResolvedValue(installation({ storeId: 'store-1' }));
    await expect(h.service.enable(storeScope, 'installation-1')).resolves.toMatchObject({ status: AppInstallationStatus.ENABLED });
    await expect(h.service.suspend(storeScope, 'installation-1')).resolves.toMatchObject({ status: AppInstallationStatus.SUSPENDED });
    await expect(h.service.updateHealth(storeScope, 'installation-1', AppHealthStatus.HEALTHY)).resolves.toMatchObject({ health: AppHealthStatus.HEALTHY });
    h.tx.appInstallation.findFirst.mockResolvedValue(null);
    await expect(h.service.enable({ tenantId: 'other' }, 'installation-1')).rejects.toBeInstanceOf(NotFoundException);
    await expect(h.service.enable({ tenantId: 'tenant-1', storeId: 'other-store' }, 'installation-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('treats omitted storeId as tenant-wide null scope rather than all tenant installations', async () => {
    const h = harness();
    h.tx.appInstallation.findFirst.mockResolvedValue(null);
    await expect(h.service.configure(scope, 'store-installation', {})).rejects.toBeInstanceOf(NotFoundException);
    expect(h.tx.appInstallation.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'store-installation',
        tenantId: 'tenant-1',
        storeId: null,
      },
    });
  });

  it('uses exact store scope for installation, permission, and secret access', async () => {
    const h = harness();
    h.tx.appInstallation.findFirst.mockResolvedValue(installation({ storeId: 'store-1' }));
    await h.service.grantPermission(storeScope, 'installation-1', 'orders.read');
    await h.service.getSecret(storeScope, 'installation-1', 'token');
    expect(h.tx.appInstallation.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'installation-1',
        tenantId: 'tenant-1',
        storeId: 'store-1',
      },
    });
  });

  it('grants/revokes explicit permissions and manages subscriptions', async () => {
    const h = harness();
    h.tx.appInstallation.findFirst.mockResolvedValue(installation());
    await expect(h.service.grantPermission(scope, 'installation-1', 'orders.read')).resolves.toBeDefined();
    await expect(h.service.revokePermission(scope, 'installation-1', 'orders.read')).resolves.toBeDefined();
    await expect(h.service.grantPermission(scope, 'installation-1', '*')).rejects.toBeInstanceOf(BadRequestException);
    await expect(h.service.setSubscription(scope, 'installation-1', 'order.confirmation.changed.v1')).resolves.toBeDefined();
    await expect(h.service.deleteSubscription(scope, 'installation-1', 'order.confirmation.changed.v1')).resolves.toBeUndefined();
  });

  it('encrypts secrets before persistence and never returns plaintext in normal results', async () => {
    const h = harness();
    h.tx.appInstallation.findFirst.mockResolvedValue(installation());
    const result = await h.service.setSecret(scope, 'installation-1', 'token', 'plain-secret');
    expect(h.encryption.encrypt).toHaveBeenCalledWith('plain-secret');
    expect(h.tx.appSecretReference.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ encryptedValue: 'v1:cipher' }), update: expect.objectContaining({ encryptedValue: 'v1:cipher' }) }));
    expect(JSON.stringify(result)).not.toContain('plain-secret');
    await expect(h.service.getSecret(scope, 'installation-1', 'token')).resolves.toBe('plain-secret');
    expect(h.encryption.decrypt).toHaveBeenCalledWith('v1:cipher');
  });

  it('persists ordinary configuration and allows opaque secret reference identifiers', async () => {
    const h = harness();
    h.tx.appInstallation.findFirst.mockResolvedValue(installation());
    const configuration = { retries: 3, region: 'dz', apiKeyReferenceId: 'secret-ref-1' };
    await expect(h.service.configure(scope, 'installation-1', configuration)).resolves.toBeDefined();
    expect(h.tx.appInstallation.update).toHaveBeenCalledWith({
      where: { id: 'installation-1' },
      data: { configuration },
    });
  });

  it.each([
    { nested: { private_key: 'plaintext' } },
    { WebhookSecret: 'plaintext' },
    { providerSecretConfig: 'plaintext' },
    { credentials: [{ clientSecret: 'plaintext' }] },
    { databasePassword: 'plaintext' },
  ])('rejects recursively detected secret-like configuration before Prisma persistence', async (configuration) => {
    const h = harness();
    await expect(
      h.service.install(scope, 'definition-1', '1.0.0', configuration as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      h.service.configure(scope, 'installation-1', configuration as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.tx.appInstallation.create).not.toHaveBeenCalled();
    expect(h.tx.appInstallation.update).not.toHaveBeenCalled();
  });

  it('keeps AppSecretReference as the only plaintext secret write boundary', async () => {
    const h = harness();
    h.tx.appInstallation.findFirst.mockResolvedValue(installation());
    await h.service.setSecret(scope, 'installation-1', 'signingKey', 'plain-signing-key');
    expect(h.encryption.encrypt).toHaveBeenCalledWith('plain-signing-key');
    expect(h.tx.appSecretReference.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ encryptedValue: 'v1:cipher' }),
    }));
    expect(JSON.stringify(h.tx.appInstallation.create.mock.calls)).not.toContain('plain-signing-key');
    expect(JSON.stringify(h.tx.appInstallation.update.mock.calls)).not.toContain('plain-signing-key');
  });

  it('resolves only enabled, subscribed, tenant/store-eligible installations', async () => {
    const h = harness();
    h.prisma.appInstallation.findMany = jest.fn().mockResolvedValue([{ id: 'installation-1', tenantId: 'tenant-1', storeId: null }]);
    const result = await h.service.resolveEligibleInstallations({ eventId: 'event-1', eventType: 'order.confirmation.changed.v1', eventVersion: 1, occurredAt: new Date().toISOString(), tenantId: 'tenant-1', storeId: 'store-1', aggregateType: 'Order', aggregateId: 'order-1', payload: {} });
    expect(result).toHaveLength(1);
    expect(h.prisma.appInstallation.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-1', status: AppInstallationStatus.ENABLED }) }));
  });

  it('resolves only tenant-wide subscriptions when an event omits storeId', async () => {
    const h = harness();
    h.prisma.appInstallation.findMany = jest.fn().mockResolvedValue([
      { id: 'tenant-installation', tenantId: 'tenant-1', storeId: null },
    ]);
    await h.service.resolveEligibleInstallations({
      eventId: 'event-1', eventType: 'x.v1', eventVersion: 1,
      occurredAt: new Date().toISOString(), tenantId: 'tenant-1',
      aggregateType: 'Order', aggregateId: 'order-1', payload: {},
    });
    expect(h.prisma.appInstallation.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId: 'tenant-1',
        OR: [{ storeId: null }],
      }),
    }));
  });

  it('resolves only tenant-wide plus the exact event store, never another store or tenant', async () => {
    const h = harness();
    h.prisma.appInstallation.findMany = jest.fn().mockResolvedValue([]);
    await h.service.resolveEligibleInstallations({
      eventId: 'event-1', eventType: 'x.v1', eventVersion: 1,
      occurredAt: new Date().toISOString(), tenantId: 'tenant-1', storeId: 'store-1',
      aggregateType: 'Order', aggregateId: 'order-1', payload: {},
    });
    expect(h.prisma.appInstallation.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId: 'tenant-1',
        OR: [{ storeId: null }, { storeId: 'store-1' }],
      }),
    }));
  });

  it('propagates transaction failures so failed installs do not report success', async () => {
    const h = harness();
    h.tx.appInstallation.create.mockRejectedValue(new Error('write failed'));
    await expect(h.service.install(scope, 'definition-1', '1.0.0')).rejects.toThrow('write failed');
    expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
