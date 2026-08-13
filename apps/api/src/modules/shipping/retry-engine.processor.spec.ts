import { RetryEngineProcessor } from './retry-engine.processor';

describe('RetryEngineProcessor canonical shipment boundary', () => {
  it('updates provider package facts but routes status through operational transitions', async () => {
    const retryRecord = {
      id: 'retry-1', action: 'CREATE_SHIPMENT', status: 'PENDING', retryCount: 0,
      entityType: 'Shipment', entityId: 'shipment-1',
      payload: { tenantId: 'tenant-1', providerId: 'MOCK', createPayload: {} },
    };
    const prisma: any = {
      retryQueue: {
        findUnique: jest.fn().mockResolvedValue(retryRecord),
        update: jest.fn().mockResolvedValue({}),
      },
      shipment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'shipment-1', tenantId: 'tenant-1', order: { storeId: 'store-1' },
        }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const shippingManager: any = {
      createShipment: jest.fn().mockResolvedValue({
        providerId: 'MOCK',
        trackingInfo: { trackingNumber: 'TRACK-1', labelUrl: null, status: 'CREATED' },
      }),
    };
    const transitions: any = { transitionShipment: jest.fn().mockResolvedValue({}) };
    const processor = new RetryEngineProcessor(prisma, shippingManager, transitions);

    await processor.process({ data: { retryRecordId: 'retry-1' }, opts: {} } as any);
    const shipmentData = prisma.shipment.update.mock.calls[0][0].data;
    expect(shipmentData).not.toHaveProperty('status');
    expect(transitions.transitionShipment).toHaveBeenCalledWith(expect.objectContaining({
      tenantId: 'tenant-1', storeId: 'store-1', shipmentId: 'shipment-1',
      to: 'WAITING_PICKUP', providerRawStatus: 'CREATED',
    }));
  });

  it('sanitizes persisted provider responses and retry errors', async () => {
    const retryRecord = {
      id: 'retry-1', action: 'CREATE_SHIPMENT', status: 'PENDING', retryCount: 0,
      entityType: 'Other', entityId: 'entity-1',
      payload: { tenantId: 'tenant-1', providerId: 'MOCK', createPayload: {} },
    };
    const prisma: any = {
      retryQueue: {
        findUnique: jest.fn().mockResolvedValue(retryRecord),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const shippingManager: any = {
      createShipment: jest.fn().mockResolvedValue({
        trackingInfo: { trackingNumber: 'TRACK-1' },
        credentials: { privateKey: 'pem', authorization: 'Bearer token' },
      }),
    };
    const processor = new RetryEngineProcessor(prisma, shippingManager, { transitionShipment: jest.fn() } as any);
    await processor.process({ data: { retryRecordId: 'retry-1' }, opts: {} } as any);
    const response = prisma.retryQueue.update.mock.calls[0][0].data.providerResponse;
    expect(response.credentials).toBe('[REDACTED]');

    shippingManager.createShipment.mockRejectedValue(
      new Error('password=hunter2 phone=0555000000'),
    );
    await expect(processor.process({ data: { retryRecordId: 'retry-1' }, opts: { attempts: 5 } } as any)).rejects.toThrow();
    const lastError = prisma.retryQueue.update.mock.calls.at(-1)[0].data.lastError;
    expect(lastError).not.toContain('hunter2');
    expect(lastError).not.toContain('0555000000');
  });
});
