import { OutboxProcessor } from './outbox.processor';

const baseEvent = {
  id: 'event-1',
  eventType: 'x.v1',
  version: 1,
  createdAt: new Date(),
  tenantId: 't',
  storeId: 's',
  aggregateType: 'A',
  aggregateId: 'a',
  payload: {},
  correlationId: null,
  causationId: null,
};

function harness(attempts: number, dispatch: jest.Mock = jest.fn().mockResolvedValue(undefined)) {
  const updateMany = jest.fn()
    .mockResolvedValueOnce({ count: 1 })
    .mockResolvedValueOnce({ count: 1 });
  const prisma: any = {
    outboxEvent: {
      updateMany,
      findUniqueOrThrow: jest.fn().mockResolvedValue({ ...baseEvent, attempts }),
    },
  };
  return { prisma, dispatcher: { dispatch }, processor: new OutboxProcessor(prisma, { dispatch }) };
}

describe('OutboxProcessor lease and retry semantics', () => {
  it('claims a PENDING event and marks a successful first attempt PROCESSED', async () => {
    const h = harness(1);
    await expect(h.processor.process('event-1')).resolves.toBe(true);
    expect(h.prisma.outboxEvent.updateMany.mock.calls[0][0].where).toEqual(expect.objectContaining({
      id: 'event-1',
      attempts: { lt: 5 },
      OR: expect.arrayContaining([
        expect.objectContaining({ status: 'PENDING' }),
        expect.objectContaining({ status: 'PROCESSING' }),
      ]),
    }));
    expect(h.prisma.outboxEvent.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: 'PROCESSING', attempts: 1 }),
      data: expect.objectContaining({ status: 'PROCESSED', processedAt: expect.any(Date) }),
    }));
  });

  it('does not reclaim a fresh PROCESSING lease', async () => {
    const prisma: any = {
      outboxEvent: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    };
    const dispatcher = { dispatch: jest.fn() };
    const processor = new OutboxProcessor(prisma, dispatcher);
    await expect(processor.process('event-1')).resolves.toBe(false);
    const staleClaim = prisma.outboxEvent.updateMany.mock.calls[0][0].where.OR[1];
    expect(staleClaim).toEqual(expect.objectContaining({
      status: 'PROCESSING',
      updatedAt: { lt: expect.any(Date) },
    }));
    expect(dispatcher.dispatch).not.toHaveBeenCalled();
  });

  it('reclaims a stale PROCESSING event using the persisted lease timestamp', async () => {
    const h = harness(2);
    await expect(h.processor.process('event-1')).resolves.toBe(true);
    const claim = h.prisma.outboxEvent.updateMany.mock.calls[0][0];
    expect(claim.where.OR[1]).toEqual(expect.objectContaining({
      status: 'PROCESSING',
      updatedAt: { lt: expect.any(Date) },
    }));
    expect(claim.data).toEqual(expect.objectContaining({
      status: 'PROCESSING',
      attempts: { increment: 1 },
      updatedAt: expect.any(Date),
    }));
  });

  it('allows only one winner when workers race to claim', async () => {
    const prisma: any = {
      outboxEvent: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    };
    const dispatcher = { dispatch: jest.fn() };
    await expect(new OutboxProcessor(prisma, dispatcher).process('event-1')).resolves.toBe(false);
    expect(dispatcher.dispatch).not.toHaveBeenCalled();
  });

  it.each([
    [1, 'PENDING'],
    [4, 'PENDING'],
    [5, 'DEAD_LETTER'],
  ] as const)('persists the correct state after failed attempt %i', async (attempts, expectedStatus) => {
    const dispatch = jest.fn().mockRejectedValue(new Error('downstream'));
    const h = harness(attempts, dispatch);
    const before = Date.now();
    await expect(h.processor.process('event-1')).resolves.toBe(false);
    const after = Date.now();
    const failure = h.prisma.outboxEvent.updateMany.mock.calls[1][0];
    expect(failure.where).toEqual(expect.objectContaining({
      id: 'event-1', status: 'PROCESSING', attempts,
    }));
    expect(failure.data).toEqual(expect.objectContaining({
      status: expectedStatus,
      lastError: 'downstream',
    }));
    if (attempts < 5) {
      const expectedDelay = Math.min(60000 * 2 ** attempts, 3600000);
      expect(failure.data.availableAt).toBeInstanceOf(Date);
      expect(failure.data.availableAt.getTime()).toBeGreaterThanOrEqual(before + expectedDelay);
      expect(failure.data.availableAt.getTime()).toBeLessThanOrEqual(after + expectedDelay);
    }
  });

  it('can succeed on the fifth and final allowed processing attempt', async () => {
    const h = harness(5);
    await expect(h.processor.process('event-1')).resolves.toBe(true);
    expect(h.dispatcher.dispatch).toHaveBeenCalledTimes(1);
    expect(h.prisma.outboxEvent.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: 'PROCESSED' }),
    }));
  });

  it('dead-letters a stale crashed fifth attempt without starting attempt six', async () => {
    const prisma: any = {
      outboxEvent: {
        updateMany: jest.fn()
          .mockResolvedValueOnce({ count: 0 })
          .mockResolvedValueOnce({ count: 1 }),
      },
    };
    const dispatcher = { dispatch: jest.fn() };
    await expect(new OutboxProcessor(prisma, dispatcher).process('event-1')).resolves.toBe(false);
    expect(prisma.outboxEvent.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        status: 'PROCESSING', attempts: { gte: 5 }, updatedAt: { lt: expect.any(Date) },
      }),
      data: expect.objectContaining({ status: 'DEAD_LETTER' }),
    }));
    expect(dispatcher.dispatch).not.toHaveBeenCalled();
  });

  it('does not report success when ownership is lost before completion', async () => {
    const h = harness(1);
    h.prisma.outboxEvent.updateMany.mockReset()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    await expect(h.processor.process('event-1')).resolves.toBe(false);
  });

  it('sanitizes dispatcher errors before persistence', async () => {
    const h = harness(1, jest.fn().mockRejectedValue(
      new Error('authorization=Bearer-token phone=0555000000'),
    ));
    await expect(h.processor.process('event-1')).resolves.toBe(false);
    const lastError = h.prisma.outboxEvent.updateMany.mock.calls[1][0].data.lastError;
    expect(lastError).not.toContain('Bearer-token');
    expect(lastError).not.toContain('0555000000');
  });
});
