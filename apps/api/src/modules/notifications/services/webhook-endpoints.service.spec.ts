import { WebhookEndpointsService } from './webhook-endpoints.service';

const endpoint = (overrides: any = {}) => ({
  id: 'endpoint-1', tenantId: 'tenant-1', url: 'https://hooks.example.com/events',
  secret: 'stored-secret', description: null, isActive: true, events: ['order.created'],
  deletedAt: null, createdAt: new Date(), updatedAt: new Date(), ...overrides,
});

describe('WebhookEndpointsService security', () => {
  function harness() {
    const prisma: any = {
      webhookEndpoint: {
        create: jest.fn().mockResolvedValue(endpoint()),
        findMany: jest.fn().mockResolvedValue([endpoint()]),
        findFirst: jest.fn().mockResolvedValue(endpoint()),
        update: jest.fn().mockResolvedValue(endpoint()),
      },
      webhookDelivery: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const audit: any = { logAction: jest.fn().mockResolvedValue(undefined) };
    const urlPolicy: any = { assertSafe: jest.fn((url: string) => url) };
    const encryption: any = {
      encrypt: jest.fn((value: string) => `v1:encrypted:${value.length}`),
    };
    return { service: new WebhookEndpointsService(prisma, audit, urlPolicy, encryption), prisma, encryption };
  }

  it('omits stored secrets from create, list, and detail responses', async () => {
    const h = harness();
    const user = { id: 'user-1' } as any;
    const results = [
      await h.service.create('tenant-1', { url: endpoint().url, events: [] }, user),
      ...(await h.service.findAll('tenant-1')),
      await h.service.findOne('tenant-1', 'endpoint-1'),
    ];
    expect(JSON.stringify(results)).not.toContain('stored-secret');
    expect(results.every((result: any) => !('secret' in result))).toBe(true);
  });

  it('encrypts new and updated signing secrets before Prisma persistence', async () => {
    const h = harness();
    const user = { id: 'user-1' } as any;
    await h.service.create('tenant-1', { url: endpoint().url, events: [], secret: 'plain-create' }, user);
    expect(h.encryption.encrypt).toHaveBeenCalledWith('plain-create');
    expect(h.prisma.webhookEndpoint.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ secret: 'v1:encrypted:12' }),
    }));

    await h.service.update('tenant-1', 'endpoint-1', {
      url: endpoint().url, events: [], secret: 'plain-update',
    }, user);
    expect(h.encryption.encrypt).toHaveBeenCalledWith('plain-update');
    expect(h.prisma.webhookEndpoint.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ secret: 'v1:encrypted:12' }),
    }));
    expect(JSON.stringify(h.prisma.webhookEndpoint.create.mock.calls)).not.toContain('plain-create');
    expect(JSON.stringify(h.prisma.webhookEndpoint.update.mock.calls)).not.toContain('plain-update');
  });

  it('encrypts a generated secret and never exposes plaintext or ciphertext in results', async () => {
    const h = harness();
    const result = await h.service.create(
      'tenant-1', { url: endpoint().url, events: [] }, { id: 'user-1' } as any,
    );
    expect(h.encryption.encrypt).toHaveBeenCalledWith(expect.any(String));
    expect(result).not.toHaveProperty('secret');
    expect(JSON.stringify(result)).not.toContain('v1:encrypted');
  });
});
