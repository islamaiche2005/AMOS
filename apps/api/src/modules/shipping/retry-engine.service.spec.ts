import { RetryEngineService } from './retry-engine.service';

describe('RetryEngineService persisted security boundary', () => {
  it('sanitizes retry payload secrets and errors while queueing identifiers only', async () => {
    const queue: any = { add: jest.fn().mockResolvedValue({}) };
    const prisma: any = { retryQueue: { create: jest.fn().mockResolvedValue({ id: 'retry-1' }) } };
    const service = new RetryEngineService(queue, prisma);
    await service.scheduleRetry(
      'Shipment', 'shipment-1', 'CREATE_SHIPMENT',
      { tenantId: 'tenant-1', createPayload: { address: 'Required retry address', privateKey: 'pem' } },
      new Error('provider failed authorization=Bearer-token password=hunter2'),
    );
    const data = prisma.retryQueue.create.mock.calls[0][0].data;
    expect(data.payload.createPayload.privateKey).toBe('[REDACTED]');
    expect(data.payload.createPayload.address).toBe('Required retry address');
    expect(data.lastError).not.toContain('Bearer-token');
    expect(data.lastError).not.toContain('hunter2');
    expect(queue.add).toHaveBeenCalledWith(
      'process-retry', { retryRecordId: 'retry-1' }, expect.any(Object),
    );
  });
});
