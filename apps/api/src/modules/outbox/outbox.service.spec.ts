import { OutboxService } from './outbox.service';

describe('OutboxService', () => {
  it('builds a canonical envelope and persists through the transaction client', async () => {
    const service = new OutboxService();
    const tx = { outboxEvent: { create: jest.fn().mockResolvedValue({ id: 'event-1' }) } };
    const event = service.build({ eventId: 'event-1', eventType: 'order.confirmation.changed.v1', eventVersion: 1, tenantId: 'tenant-a', storeId: 'store-a', aggregateType: 'OrderConfirmation', aggregateId: 'confirmation-a', payload: { previousState: 'PENDING', newState: 'CONFIRMED' } });
    expect(event.eventId).toBe('event-1');
    expect(event.eventType).toBe('order.confirmation.changed.v1');
    await service.write(tx, event);
    expect(tx.outboxEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ id: 'event-1', tenantId: 'tenant-a', storeId: 'store-a', aggregateId: 'confirmation-a', version: 1 }) }));
  });
  it('propagates transaction write failures and never adds secret fields', async () => {
    const service = new OutboxService();
    const tx = { outboxEvent: { create: jest.fn().mockRejectedValue(new Error('rollback')) } };
    const event = service.build({ eventType: 'x.v1', eventVersion: 1, tenantId: 't', storeId: 's', aggregateType: 'A', aggregateId: 'a', payload: { previousState: 'A', newState: 'B' } });
    expect(event.payload).not.toHaveProperty('password');
    await expect(service.write(tx, event)).rejects.toThrow('rollback');
  });
});
