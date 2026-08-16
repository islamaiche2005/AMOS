import { RetryEngineProcessor } from './retry-engine.processor';

describe('RetryEngineProcessor canonical shipment boundary', () => {
  it('fences the legacy CREATE_SHIPMENT retry path from provider submission', async () => {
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
    };
    const shippingManager: any = {
      createShipment: jest.fn(),
    };
    const transitions: any = { transitionShipment: jest.fn().mockResolvedValue({}) };
    const processor = new RetryEngineProcessor(prisma, shippingManager, transitions);

    await expect(processor.process({ data: { retryRecordId: 'retry-1' }, opts: {} } as any))
      .rejects.toThrow('ShipmentSyncJob');
    expect(shippingManager.createShipment).not.toHaveBeenCalled();
    expect(transitions.transitionShipment).not.toHaveBeenCalled();
  });

  it('persists a bounded safe error for fenced legacy retry records', async () => {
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
    const shippingManager: any = { createShipment: jest.fn() };
    const processor = new RetryEngineProcessor(prisma, shippingManager, { transitionShipment: jest.fn() } as any);
    await expect(processor.process({ data: { retryRecordId: 'retry-1' }, opts: { attempts: 5 } } as any)).rejects.toThrow();
    const lastError = prisma.retryQueue.update.mock.calls.at(-1)[0].data.lastError;
    expect(lastError).toContain('ShipmentSyncJob');
    expect(lastError.length).toBeLessThanOrEqual(255);
    expect(shippingManager.createShipment).not.toHaveBeenCalled();
  });
});
