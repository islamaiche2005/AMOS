import { OutboxProcessor } from './outbox.processor';

const event = { id: 'event-1', eventType: 'x.v1', version: 1, createdAt: new Date(), tenantId: 't', storeId: 's', aggregateType: 'A', aggregateId: 'a', payload: {}, correlationId: null, causationId: null, attempts: 0 };
describe('OutboxProcessor', () => {
  it('claims and processes a pending event', async () => {
    const prisma: any = { outboxEvent: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: jest.fn().mockResolvedValue(event), update: jest.fn().mockResolvedValue({}) } };
    const dispatcher = { dispatch: jest.fn().mockResolvedValue(undefined) };
    await expect(new OutboxProcessor(prisma, dispatcher).process('event-1')).resolves.toBe(true);
    expect(prisma.outboxEvent.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'PROCESSED', processedAt: expect.any(Date) }) }));
  });
  it('retries with bounded backoff and dead-letters at max attempts', async () => {
    const prisma: any = { outboxEvent: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: jest.fn().mockResolvedValue({ ...event, attempts: 4 }), update: jest.fn().mockResolvedValue({}) } };
    const dispatcher = { dispatch: jest.fn().mockRejectedValue(new Error('downstream')) };
    await expect(new OutboxProcessor(prisma, dispatcher).process('event-1')).resolves.toBe(false);
    expect(prisma.outboxEvent.update).toHaveBeenLastCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'DEAD_LETTER', lastError: 'downstream' }) }));
  });
  it('does not process a concurrently claimed event', async () => {
    const prisma: any = { outboxEvent: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) } };
    const dispatcher = { dispatch: jest.fn() };
    await expect(new OutboxProcessor(prisma, dispatcher).process('event-1')).resolves.toBe(false);
    expect(dispatcher.dispatch).not.toHaveBeenCalled();
  });
});
