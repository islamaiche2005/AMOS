import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfirmationStatus, DeliveryType, OrderStatus, Prisma } from '@prisma/client';
import { AlgeriaCommercePackService } from '../algeria-commerce-pack/algeria-commerce-pack.service';
import { ConfirmationCenterService } from './confirmation-center.service';
import { ConfirmationAttemptOutcome } from './confirmation-center.types';

describe('ConfirmationCenterService', () => {
  const tx: any = {
    order: { findFirst: jest.fn(), update: jest.fn() },
    tenantMembership: { findFirst: jest.fn() },
    orderConfirmation: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    confirmationAttempt: { create: jest.fn() },
  };
  const prisma: any = {
    $transaction: jest.fn(async (callback) => callback(tx)),
    order: { findMany: jest.fn(), count: jest.fn(), findFirst: jest.fn() },
    tenantMembership: { findMany: jest.fn() },
    orderNote: { create: jest.fn() },
  };
  const transitions = { transitionConfirmation: jest.fn() };
  const audit = { logAction: jest.fn() };
  const service = new ConfirmationCenterService(
    prisma, transitions as any, audit as any, new AlgeriaCommercePackService(),
  );
  const scope = { tenantId: 'tenant-1', storeId: 'store-1', userId: 'user-1', membershipId: 'membership-1' };
  const order = {
    id: 'order-1', orderNumber: 'ORD-1', createdAt: new Date('2026-08-13'), status: OrderStatus.PENDING,
    deliveryType: DeliveryType.OFFICE,
    subtotal: new Prisma.Decimal(2000), shippingCost: new Prisma.Decimal(500), total: new Prisma.Decimal(2500), currency: 'DZD',
    customer: { id: 'customer-1', firstName: 'Amina', lastName: 'Test', phonePrimary: '+213555123456', phoneSecondary: null },
    address: {
      customerName: 'Amina Test', customerPhone: '+213555123456', customerPhone2: '+213666123456',
      communeId: 'Alger Centre', address: '10 Rue', wilaya: { id: 'w16', code: 16, nameAr: 'الجزائر', nameFr: 'Alger' },
    },
    items: [{ productId: 'p1', productVariantId: 'v1', productName: 'Product', variantName: null, quantity: 2, unitPrice: new Prisma.Decimal(1000), totalPrice: new Prisma.Decimal(2000), currency: 'DZD' }],
    assignee: null,
    notes: [{ id: 'note-1', content: 'Customer note', membershipId: 'm1', createdAt: new Date() }],
    confirmation: {
      id: 'confirmation-1', status: ConfirmationStatus.ATTEMPTING, attemptCount: 1, lastAttemptAt: new Date(),
      attempts: [{ id: 'attempt-1', outcome: 'NO_ANSWER', channel: 'PHONE', notes: 'No response', actorId: 'user-1', occurredAt: new Date() }],
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.order.findMany.mockResolvedValue([order]);
    prisma.order.count.mockResolvedValue(1);
    prisma.order.findFirst.mockResolvedValue(order);
    prisma.tenantMembership.findMany.mockResolvedValue([
      { id: 'assignee-1', user: { id: 'user-2', firstName: 'Agent', lastName: 'One' } },
    ]);
    tx.order.findFirst.mockResolvedValue({ id: 'order-1', assigneeId: null });
    tx.tenantMembership.findFirst.mockResolvedValue({ id: 'assignee-1', user: { id: 'user-2', firstName: 'Agent', lastName: 'One' } });
    tx.order.update.mockResolvedValue({ id: 'order-1', assigneeId: 'assignee-1' });
    tx.orderConfirmation.findUnique.mockResolvedValue({ id: 'confirmation-1' });
    tx.confirmationAttempt.create.mockResolvedValue({ id: 'attempt-2', outcome: 'NO_ANSWER', channel: 'PHONE', actorId: 'user-1', occurredAt: new Date() });
    tx.orderConfirmation.update.mockResolvedValue({});
    transitions.transitionConfirmation.mockResolvedValue({ id: 'confirmation-1', status: ConfirmationStatus.CONFIRMED });
    prisma.orderNote.create.mockResolvedValue({ id: 'note-2', content: 'Safe note', membershipId: 'membership-1', createdAt: new Date() });
  });

  it('lists tenant/store-isolated work with bounded pagination and deterministic ordering', async () => {
    const result = await service.list(scope, { page: 2, limit: 25 });
    expect(prisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null }),
      skip: 25, take: 25, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    }));
    expect(result.meta).toEqual({ total: 1, page: 2, limit: 25, totalPages: 1 });
  });

  it('filters PENDING work across persisted and not-yet-persisted confirmations', async () => {
    await service.list(scope, { state: ConfirmationStatus.PENDING });
    expect(prisma.order.findMany.mock.calls[0][0].where.OR).toEqual([
      { confirmation: { is: null } },
      { confirmation: { is: { status: ConfirmationStatus.PENDING } } },
    ]);
  });

  it('filters by assignee and unassigned state', async () => {
    await service.list(scope, { assigneeId: 'assignee-1', unassigned: false });
    expect(prisma.order.findMany.mock.calls[0][0].where.assigneeId).toBe('assignee-1');
    await service.list(scope, { unassigned: true });
    expect(prisma.order.findMany.mock.calls[1][0].where.assigneeId).toBeNull();
  });

  it('normalizes Algerian phone search before scoped lookup', async () => {
    await service.list(scope, { search: '0555 12 34 56' });
    expect(prisma.order.findMany.mock.calls[0][0].where.AND[0].OR).toEqual(expect.arrayContaining([
      { address: { is: { customerPhone: '+213555123456' } } },
      { customer: { is: { phonePrimary: '+213555123456' } } },
    ]));
  });

  it('filters attempts by provider-neutral outcome', async () => {
    await service.list(scope, { attemptOutcome: ConfirmationAttemptOutcome.NO_ANSWER });
    expect(prisma.order.findMany.mock.calls[0][0].where.confirmation.is.attempts).toEqual({ some: { outcome: 'NO_ANSWER' } });
  });

  it('returns only the normalized operational read model', async () => {
    const result = await service.detail(scope, 'order-1');
    expect(result.customer).toEqual({ id: 'customer-1', name: 'Amina Test', phone: '+213555123456', secondaryPhone: '+213666123456' });
    expect(result.delivery.mode).toBe('STOP_DESK');
    expect(result.commercial.total.toString()).toBe('2500');
    expect(result).not.toHaveProperty('passwordHash');
    expect(result.customer).not.toHaveProperty('email');
    expect(result).not.toHaveProperty('metadata');
  });

  it('rejects cross-tenant, cross-store, and missing detail through one scoped query', async () => {
    prisma.order.findFirst.mockResolvedValue(null);
    await expect(service.detail(scope, 'other-order')).rejects.toThrow(NotFoundException);
    expect(prisma.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'other-order', tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null },
    }));
  });

  it('assigns only an active same-tenant membership with target-store access or owner role', async () => {
    await service.assign(scope, 'order-1', { assigneeId: 'assignee-1' });
    expect(tx.tenantMembership.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'assignee-1', tenantId: 'tenant-1', isActive: true,
        OR: expect.arrayContaining([
          expect.objectContaining({
            roles: {
              some: {
                role: expect.objectContaining({ tenantId: null, isSystem: true }),
              },
            },
          }),
          expect.objectContaining({
            AND: expect.arrayContaining([
              { storeAccess: { some: { storeId: 'store-1' } } },
            ]),
          }),
        ]),
      }),
    }));
    const assigneeWhere = tx.tenantMembership.findFirst.mock.calls[0][0].where;
    const permissionRoles = assigneeWhere.OR[1].AND.slice(1).map(
      (condition: any) => condition.roles.some.role,
    );
    for (const role of permissionRoles) {
      expect(role.OR).toEqual([
        { tenantId: 'tenant-1' },
        { tenantId: null, isSystem: true },
      ]);
    }
    expect(tx.order.update).toHaveBeenCalledWith({ where: { id: 'order-1' }, data: { assigneeId: 'assignee-1' }, select: { id: true, assigneeId: true } });
    expect(audit.logAction).toHaveBeenCalledWith(expect.objectContaining({ action: 'confirmation.assign', membershipId: 'membership-1' }));
  });

  it('lists only bounded eligible assignees in tenant/store scope', async () => {
    await expect(service.listAssignees(scope)).resolves.toEqual([
      { membershipId: 'assignee-1', userId: 'user-2', name: 'Agent One' },
    ]);
    expect(prisma.tenantMembership.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId: 'tenant-1', isActive: true,
        OR: expect.arrayContaining([
          expect.objectContaining({
            AND: expect.arrayContaining([
              { storeAccess: { some: { storeId: 'store-1' } } },
            ]),
          }),
        ]),
      }),
      take: 100,
      orderBy: [{ joinedAt: 'asc' }, { id: 'asc' }],
    }));
  });

  it('rejects a cross-tenant or store-ineligible assignee', async () => {
    tx.tenantMembership.findFirst.mockResolvedValue(null);
    await expect(service.assign(scope, 'order-1', { assigneeId: 'foreign' })).rejects.toThrow(BadRequestException);
    expect(tx.order.update).not.toHaveBeenCalled();
  });

  it('records an attempt without changing confirmation state', async () => {
    await service.recordAttempt(scope, 'order-1', { outcome: ConfirmationAttemptOutcome.NO_ANSWER });
    expect(tx.confirmationAttempt.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      tenantId: 'tenant-1', storeId: 'store-1', confirmationId: 'confirmation-1', outcome: 'NO_ANSWER',
      actorId: 'user-1', occurredAt: expect.any(Date),
    }) });
    expect(tx.orderConfirmation.update).toHaveBeenCalledWith({
      where: { id: 'confirmation-1' }, data: { attemptCount: { increment: 1 }, lastAttemptAt: expect.any(Date) },
    });
    expect(transitions.transitionConfirmation).not.toHaveBeenCalled();
  });

  it('rejects an invalid attempt outcome at the service boundary', async () => {
    await expect(service.recordAttempt(scope, 'order-1', { outcome: 'CONFIRMED' as any })).rejects.toThrow('Invalid confirmation attempt outcome');
    expect(tx.confirmationAttempt.create).not.toHaveBeenCalled();
  });

  it('creates PENDING confirmation persistence for the first operational attempt', async () => {
    tx.orderConfirmation.findUnique.mockResolvedValue(null);
    tx.orderConfirmation.create.mockResolvedValue({ id: 'new-confirmation', status: ConfirmationStatus.PENDING });
    await service.recordAttempt(scope, 'order-1', { outcome: ConfirmationAttemptOutcome.BUSY });
    expect(tx.orderConfirmation.create).toHaveBeenCalledWith({ data: { tenantId: 'tenant-1', storeId: 'store-1', orderId: 'order-1' } });
  });

  it('uses only the server actor and timestamp for attempts', async () => {
    await service.recordAttempt(scope, 'order-1', { outcome: ConfirmationAttemptOutcome.ANSWERED } as any);
    const data = tx.confirmationAttempt.create.mock.calls[0][0].data;
    expect(data.actorId).toBe('user-1');
    expect(data.occurredAt).toBeInstanceOf(Date);
    expect(data).not.toHaveProperty('createdAt');
  });

  it('rejects oversized or unsafe operational text', async () => {
    await expect(service.recordAttempt(scope, 'order-1', {
      outcome: ConfirmationAttemptOutcome.ANSWERED, notes: 'x'.repeat(501),
    })).rejects.toThrow(BadRequestException);
    await expect(service.addNote(scope, 'order-1', { content: '<script>alert(1)</script>' })).rejects.toThrow(BadRequestException);
  });

  it('delegates every state change to the canonical P0 transition service', async () => {
    await service.transition(scope, 'order-1', { to: ConfirmationStatus.CONFIRMED, notes: 'Confirmed by phone' });
    expect(transitions.transitionConfirmation).toHaveBeenCalledWith({
      tenantId: 'tenant-1', storeId: 'store-1', actorId: 'user-1', orderId: 'order-1',
      to: ConfirmationStatus.CONFIRMED, channel: 'MANUAL', notes: 'Confirmed by phone', reason: undefined,
    });
  });

  it('propagates invalid canonical transition rejection without direct status writes', async () => {
    transitions.transitionConfirmation.mockRejectedValue(new BadRequestException('Invalid confirmation transition'));
    await expect(service.transition(scope, 'order-1', { to: ConfirmationStatus.CONFIRMED })).rejects.toThrow('Invalid confirmation transition');
    expect(tx.orderConfirmation.update).not.toHaveBeenCalled();
  });

  it('persists a bounded tenant/order note with server membership identity', async () => {
    await service.addNote(scope, 'order-1', { content: '  Safe note  ' });
    expect(prisma.orderNote.create).toHaveBeenCalledWith({
      data: { tenantId: 'tenant-1', orderId: 'order-1', membershipId: 'membership-1', content: 'Safe note' },
      select: { id: true, content: true, membershipId: true, createdAt: true },
    });
  });
});
