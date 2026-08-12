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
    return { service: new WebhookEndpointsService(prisma, audit, urlPolicy), prisma };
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
});
