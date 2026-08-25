import { NotFoundException } from '@nestjs/common';
import {
  ConfirmationStatus,
  OrderStatus,
  ShipmentStatus,
} from '@prisma/client';
import { AlgeriaCommercePackService } from '../algeria-commerce-pack/algeria-commerce-pack.service';
import { CustomerOperationsService } from './customer-operations.service';

describe('CustomerOperationsService', () => {
  let prisma: any;
  let service: CustomerOperationsService;

  const tenantId = 'tenant-a';
  const storeId = 'store-a';
  const customerId = 'customer-a';

  beforeEach(() => {
    prisma = {
      store: { findFirst: jest.fn().mockResolvedValue({ id: storeId }) },
      customer: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue({
          id: customerId,
          firstName: 'Amina',
          lastName: 'Test',
          phonePrimary: '+213555123456',
          phoneSecondary: null,
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
        count: jest.fn().mockResolvedValue(0),
      },
      order: {
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({
          _sum: { total: null },
          _min: { createdAt: null },
          _max: { createdAt: null },
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      confirmationAttempt: { count: jest.fn().mockResolvedValue(0) },
    };
    service = new CustomerOperationsService(prisma, new AlgeriaCommercePackService());
  });

  it('lists only customers with explicit tenant/store order evidence and bounded deterministic pagination', async () => {
    prisma.customer.findMany.mockResolvedValue([{
      id: customerId,
      firstName: 'Amina',
      lastName: 'Test',
      phonePrimary: '+213555123456',
      phoneSecondary: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      _count: { orders: 2 },
      orders: [{
        id: 'order-a', orderNumber: 'ORD-1', status: OrderStatus.PENDING,
        total: 2500, currency: 'DZD', createdAt: new Date('2026-08-01T00:00:00.000Z'),
        address: null,
      }],
    }]);
    prisma.customer.count.mockResolvedValue(1);

    const result = await service.list(tenantId, storeId, { page: 2, limit: 25 });

    expect(prisma.customer.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId,
        orders: { some: expect.objectContaining({ tenantId, storeId, deletedAt: null }) },
      }),
      skip: 25,
      take: 25,
      orderBy: [{ lastOrderAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    }));
    expect(result.items[0]).toEqual(expect.objectContaining({
      id: customerId,
      name: 'Amina Test',
      orderCount: 2,
    }));
    expect(result.items[0]).not.toHaveProperty('tenantId');
    expect(result.items[0]).not.toHaveProperty('notes');
  });

  it('normalizes Algerian phone search without weakening store scope', async () => {
    await service.list(tenantId, storeId, { search: '0555 12 34 56' });

    const where = prisma.customer.findMany.mock.calls[0][0].where;
    expect(where.orders.some.storeId).toBe(storeId);
    expect(where.OR).toEqual(expect.arrayContaining([
      { phonePrimary: { contains: '+213555123456', mode: 'insensitive' } },
      { phoneSecondary: { contains: '0555123456', mode: 'insensitive' } },
    ]));
  });

  it('applies Wilaya and activity filters to store order evidence', async () => {
    await service.list(tenantId, storeId, {
      wilayaId: '11111111-1111-4111-8111-111111111111',
      activityFrom: '2026-08-01T00:00:00.000Z',
      activityTo: '2026-08-31T23:59:59.999Z',
    });

    expect(prisma.customer.findMany.mock.calls[0][0].where.orders.some).toEqual(
      expect.objectContaining({
        tenantId,
        storeId,
        address: { is: { wilayaId: '11111111-1111-4111-8111-111111111111' } },
        createdAt: {
          gte: new Date('2026-08-01T00:00:00.000Z'),
          lte: new Date('2026-08-31T23:59:59.999Z'),
        },
      }),
    );
  });

  it('rejects a store outside the tenant before querying customer data', async () => {
    prisma.store.findFirst.mockResolvedValue(null);

    await expect(service.list(tenantId, 'store-other', {})).rejects.toThrow(NotFoundException);
    expect(prisma.customer.findMany).not.toHaveBeenCalled();
  });

  it('rejects a customer without an order in the explicit store', async () => {
    prisma.customer.findFirst.mockResolvedValue(null);

    await expect(service.detail(tenantId, storeId, 'customer-other')).rejects.toThrow(
      'Customer not found in tenant/store scope',
    );
    expect(prisma.customer.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'customer-other',
        tenantId,
        orders: { some: expect.objectContaining({ storeId }) },
      }),
    }));
  });

  it('derives evidence-based aggregates and withholds ratios below the minimum sample', async () => {
    prisma.order.count
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);
    prisma.order.aggregate.mockResolvedValue({
      _sum: { total: 4200 },
      _min: { createdAt: new Date('2026-01-01T00:00:00.000Z') },
      _max: { createdAt: new Date('2026-08-01T00:00:00.000Z') },
    });
    prisma.confirmationAttempt.count.mockResolvedValue(3);

    const result = await service.detail(tenantId, storeId, customerId);

    expect(result.commerce).toEqual(expect.objectContaining({
      totalOrders: 2,
      confirmedOrders: 1,
      deliveredOrders: 1,
      returnedOrders: 1,
      historicalOrderValue: 4200,
    }));
    expect(result.operations.confirmation.successRatio).toBeNull();
    expect(result.operations.delivery.successRatio).toBeNull();
    expect(result.operations.confirmationAttempts).toBe(3);
    expect(result.notes).toBeNull();
    expect(result.risk).toBeNull();
  });

  it('calculates transparent confirmation and delivery ratios at sufficient sample size', async () => {
    prisma.order.count
      .mockResolvedValueOnce(8)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(3);

    const result = await service.detail(tenantId, storeId, customerId);

    expect(result.operations.confirmation).toEqual(expect.objectContaining({
      terminalSample: 4,
      successRatio: 75,
    }));
    expect(result.operations.delivery).toEqual(expect.objectContaining({
      terminalSample: 4,
      successRatio: 75,
    }));
    expect(result.operations.cod.settlementRatio).toBeCloseTo(66.67);
  });

  it('uses canonical confirmation, shipment, return, and COD state filters', async () => {
    await service.detail(tenantId, storeId, customerId);

    const confirmationCall = prisma.order.count.mock.calls[1][0].where;
    const deliveryCall = prisma.order.count.mock.calls[3][0].where;
    const returnCall = prisma.order.count.mock.calls[4][0].where;
    expect(confirmationCall.confirmation.is.status).toBe(ConfirmationStatus.CONFIRMED);
    expect(deliveryCall.AND[0].OR).toEqual(expect.arrayContaining([
      { shipments: { some: { tenantId, canonicalStatus: ShipmentStatus.DELIVERED } } },
    ]));
    expect(returnCall.OR).toEqual(expect.arrayContaining([
      { shipments: { some: { tenantId, canonicalStatus: ShipmentStatus.RETURNED } } },
    ]));
    expect(prisma.order.count.mock.calls[6][0].where.codSettlement.is.storeId).toBe(storeId);
  });

  it('flags deterministic normalized phone overlap without auto-merging', async () => {
    prisma.customer.findMany.mockResolvedValue([
      {
        id: 'duplicate-a', firstName: 'Amel', lastName: null,
        phonePrimary: '0555 12 34 56', phoneSecondary: null,
      },
    ]);

    const result = await service.detail(tenantId, storeId, customerId);

    expect(result.duplicateReview).toEqual({
      flagged: true,
      truncated: false,
      autoMerge: false,
      candidates: [{
        id: 'duplicate-a',
        name: 'Amel',
        phoneEnding: '••••3456',
        reason: 'NORMALIZED_PHONE_OVERLAP',
      }],
    });
    expect(prisma.customer.findMany.mock.calls[0][0].where.orders.some.storeId).toBe(storeId);
  });

  it('does not flag unrelated phone candidates returned by a broad suffix query', async () => {
    prisma.customer.findMany.mockResolvedValue([
      {
        id: 'unrelated', firstName: 'Other', lastName: null,
        phonePrimary: '+213666999999', phoneSecondary: null,
      },
    ]);

    const result = await service.detail(tenantId, storeId, customerId);

    expect(result.duplicateReview.flagged).toBe(false);
    expect(result.duplicateReview.candidates).toEqual([]);
  });

  it('returns bounded deterministic order history from immutable commercial snapshots', async () => {
    prisma.customer.findFirst.mockResolvedValue({ id: customerId });
    prisma.order.findMany.mockResolvedValue([{
      id: 'order-a', orderNumber: 'ORD-1', status: OrderStatus.DELIVERED,
      createdAt: new Date('2026-08-01T00:00:00.000Z'), subtotal: 2000,
      discountTotal: 100, shippingCost: 300, total: 2200, currency: 'DZD',
      discountSnapshot: { version: 1, couponId: null, code: 'SAVE', type: 'FIXED', configuredValue: '100.00', appliedAmount: '100.00', freeShippingApplied: false, secret: 'drop' },
      shippingSnapshot: { version: 1, deliveryMode: 'HOME', amount: '300.00', currency: 'DZD', wilayaId: 'w', wilayaCode: 16, commune: 'Alger', storeShippingProviderId: null, explicitFreeShipping: false, freeShippingSource: null, lines: [], quoteFingerprint: 'hash', providerSecret: 'drop' },
      items: [{ id: 'item-a', productName: 'Historical title', variantName: 'Black / L', selectedAttributes: [{ attributeId: 'a', attributeName: 'Color', valueId: 'v', value: 'Black', secret: 'drop' }], sku: 'SKU-1', quantity: 1, unitPrice: 2000, totalPrice: 2000, currency: 'DZD' }],
      confirmation: { status: ConfirmationStatus.CONFIRMED, attemptCount: 1, lastAttemptAt: null },
      fulfillment: { status: 'READY' }, shipments: [{ canonicalStatus: ShipmentStatus.DELIVERED }],
      returns: [], codSettlement: { status: 'COD_SETTLED' },
    }]);
    prisma.order.count.mockResolvedValue(1);

    const result = await service.orderHistory(tenantId, storeId, customerId, { page: 2, limit: 10 });

    expect(prisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId, storeId, customerId }),
      skip: 10,
      take: 10,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    }));
    expect(result.items[0].commercialSnapshot.items[0]).toEqual(expect.objectContaining({
      productName: 'Historical title',
      variantName: 'Black / L',
      selectedAttributes: [{ attributeId: 'a', attributeName: 'Color', valueId: 'v', value: 'Black' }],
    }));
    expect(result.items[0].commercialSnapshot.discount).not.toHaveProperty('secret');
    expect(result.items[0].commercialSnapshot.shipping).not.toHaveProperty('providerSecret');
  });

  it('keeps legacy incomplete snapshots explicit instead of inventing commercial data', async () => {
    prisma.customer.findFirst.mockResolvedValue({ id: customerId });
    prisma.order.findMany.mockResolvedValue([{
      id: 'legacy', orderNumber: 'LEGACY', status: OrderStatus.PENDING,
      createdAt: new Date(), subtotal: 0, discountTotal: 0, shippingCost: 0, total: 0, currency: 'DZD',
      discountSnapshot: null, shippingSnapshot: null,
      items: [{ id: 'item', productName: 'Legacy snapshot', variantName: null, selectedAttributes: null, sku: null, quantity: 1, unitPrice: 0, totalPrice: 0, currency: 'DZD' }],
      confirmation: null, fulfillment: null, shipments: [], returns: [], codSettlement: null,
    }]);
    prisma.order.count.mockResolvedValue(1);

    const result = await service.orderHistory(tenantId, storeId, customerId, {});

    expect(result.items[0].commercialSnapshot.discount).toBeNull();
    expect(result.items[0].commercialSnapshot.shipping).toBeNull();
    expect(result.items[0].commercialSnapshot.items[0].selectedAttributes).toEqual([]);
  });
});
