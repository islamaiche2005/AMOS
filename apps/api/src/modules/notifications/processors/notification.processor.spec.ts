import { NotificationChannel } from '@prisma/client';
import { NotificationProcessor } from './notification.processor';

describe('NotificationProcessor webhook secret boundary', () => {
  function harness(storedSecret = 'v1:encrypted') {
    const prisma: any = {
      webhookDelivery: {
        findFirst: jest.fn().mockResolvedValue({
          webhookEndpoint: { url: 'https://hooks.example.com/events', secret: storedSecret },
          event: { payload: { orderId: 'order-1' }, eventName: 'order.created' },
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      notificationDelivery: { update: jest.fn().mockResolvedValue({}) },
    };
    const provider: any = { send: jest.fn().mockResolvedValue({ success: true, providerId: 'provider-1' }) };
    const registry: any = { getDefaultProvider: jest.fn().mockReturnValue(provider) };
    const urlPolicy: any = { assertSafe: jest.fn((url: string) => url) };
    const encryption: any = { decrypt: jest.fn().mockReturnValue('plain-signing-secret') };
    return {
      processor: new NotificationProcessor(prisma, registry, urlPolicy, encryption),
      prisma, provider, encryption,
    };
  }

  it('loads by tenant scope and decrypts only at the signing provider-use boundary', async () => {
    const h = harness();
    await h.processor.process({
      data: { deliveryType: 'webhook', deliveryId: 'delivery-1', channel: NotificationChannel.WEBHOOK, tenantId: 'tenant-1' },
      attemptsMade: 0,
    } as any);
    expect(h.prisma.webhookDelivery.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'delivery-1',
        webhookEndpoint: expect.objectContaining({ tenantId: 'tenant-1' }),
      }),
    }));
    expect(h.encryption.decrypt).toHaveBeenCalledWith('v1:encrypted');
    expect(h.provider.send).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ secret: 'plain-signing-secret' }),
    }));
  });

  it('fails safely for malformed encrypted values without persisting them in error text', async () => {
    const h = harness('v1:malformed');
    h.encryption.decrypt.mockImplementation(() => { throw new Error('Decryption failed'); });
    await expect(h.processor.process({
      data: { deliveryType: 'webhook', deliveryId: 'delivery-1', channel: NotificationChannel.WEBHOOK, tenantId: 'tenant-1' },
      attemptsMade: 1,
    } as any)).rejects.toThrow('Decryption failed');
    expect(h.provider.send).not.toHaveBeenCalled();
    const persisted = h.prisma.webhookDelivery.update.mock.calls.at(-1)?.[0]?.data?.error;
    expect(persisted).toBe('Decryption failed');
    expect(persisted).not.toContain('v1:malformed');
  });

  it('sanitizes provider errors before persistence', async () => {
    const h = harness();
    h.provider.send.mockResolvedValue({ success: false, error: 'authorization=Bearer-token password=hunter2' });
    await expect(h.processor.process({
      data: { deliveryType: 'webhook', deliveryId: 'delivery-1', channel: NotificationChannel.WEBHOOK, tenantId: 'tenant-1' },
      attemptsMade: 1,
    } as any)).rejects.toThrow();
    const errors = h.prisma.webhookDelivery.update.mock.calls.map((call: any[]) => call[0].data.error).filter(Boolean);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.every((value: string) => !value.includes('hunter2') && !value.includes('Bearer-token'))).toBe(true);
  });
});
