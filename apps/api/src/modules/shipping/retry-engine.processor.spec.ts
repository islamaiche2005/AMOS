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
});
