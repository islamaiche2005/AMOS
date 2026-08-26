import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import {
  DeliveryType,
  OrderStatus,
  Prisma,
  ShippingPricingDeliveryMode,
} from '@prisma/client';
import { OrdersService } from './orders.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PricingService } from '../pricing/pricing.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OutboxService } from '../outbox/outbox.service';

describe('OrdersService', () => {
  let service: OrdersService;

  const mockPrisma: any = {
    $transaction: jest.fn(),
    store: { findFirst: jest.fn(), update: jest.fn() },
    customer: { findFirst: jest.fn(), create: jest.fn() },
    coupon: { findFirst: jest.fn() },
    wilaya: { findUnique: jest.fn() },
    productVariant: { findFirst: jest.fn() },
    inventory: { findFirst: jest.fn(), update: jest.fn() },
    order: {
      create: jest.fn(), findMany: jest.fn(), count: jest.fn(),
      findFirst: jest.fn(), update: jest.fn(),
    },
  };
  const mockPricingService = { calculateOrderTotals: jest.fn() };
  const mockAuditService = { logAction: jest.fn() };
  const mockEventEmitter = { emit: jest.fn() };
  const mockOutboxService = {
    build: jest.fn((input) => ({
      eventId: 'event-1', occurredAt: '2026-08-17T00:00:00.000Z', ...input,
    })),
    write: jest.fn(),
  };

  const createDto = (overrides: Record<string, unknown> = {}): any => ({
    storeId: 'store-1',
    customerName: 'Amina Test',
    customerPhone: '+213555000000',
    wilayaId: 'wilaya-16',
    communeId: 'Alger Centre',
    address: '10 Rue',
    deliveryType: DeliveryType.HOME,
    items: [{ productId: 'product-1', productVariantId: 'variant-1', quantity: 2 }],
    ...overrides,
  });

  const createContext = (overrides: Record<string, unknown> = {}): any => ({
    currency: 'DZD',
    shippingPricing: {
      commune: 'Alger Centre',
      deliveryMode: ShippingPricingDeliveryMode.HOME,
      storeShippingProviderId: 'provider-1',
    },
    ...overrides,
  });

  const pricingResult = (overrides: Record<string, unknown> = {}): any => ({
    subtotal: 200,
    shippingCost: 50,
    discountTotal: 0,
    couponDiscount: 0,
    taxTotal: 0,
    grandTotal: 250,
    appliedCouponId: undefined,
    freeShippingApplied: false,
    items: [{
      productId: 'product-1', productVariantId: 'variant-1', quantity: 2,
      unitPrice: 100, totalPrice: 200, discountAmount: 0, finalPrice: 200,
    }],
    shippingResolution: {
      amount: new Prisma.Decimal(50),
      currency: 'DZD',
      explicitFreeShipping: false,
      lines: [{
        productId: 'product-1', productVariantId: 'variant-1', ruleId: 'rule-1',
        amount: new Prisma.Decimal(50), explicitFreeShipping: false,
      }],
    },
    ...overrides,
  });

  const persistedOrder = (overrides: Record<string, unknown> = {}): any => ({
    id: 'order-1',
    tenantId: 'tenant-1',
    storeId: 'store-1',
    orderNumber: 'ORD-STORE1-001001',
    status: OrderStatus.PENDING,
    checkoutIdempotencyKeyHash: null,
    checkoutRequestHash: null,
    orderSequence: 1001,
    discountSnapshot: {},
    shippingSnapshot: {},
    items: [],
    address: null,
    customer: null,
    ...overrides,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (callback: any) => callback(mockPrisma));
    mockPrisma.store.findFirst.mockResolvedValue({ id: 'store-1' });
    mockPrisma.store.update.mockResolvedValue({ nextOrderSeq: 1001 });
    mockPrisma.customer.findFirst.mockResolvedValue({ id: 'customer-1' });
    mockPrisma.customer.create.mockResolvedValue({ id: 'customer-1' });
    mockPrisma.coupon.findFirst.mockResolvedValue(null);
    mockPrisma.wilaya.findUnique.mockResolvedValue({ id: 'wilaya-16', code: 16 });
    mockPrisma.productVariant.findFirst.mockResolvedValue({
      id: 'variant-1',
      name: 'Large / Black',
      sku: 'SKU-1',
      barcode: 'BAR-1',
      price: new Prisma.Decimal(100),
      product: { id: 'product-1', name: 'Immutable Product' },
      attributeValues: [
        { attributeValue: { id: 'value-l', value: 'L', attribute: { id: 'attr-size', name: 'Size' } } },
        { attributeValue: { id: 'value-black', value: 'Black', attribute: { id: 'attr-color', name: 'Color' } } },
      ],
    });
    mockPrisma.inventory.findFirst.mockResolvedValue({ id: 'inventory-1', available: 10 });
    mockPrisma.order.findFirst.mockResolvedValue(null);
    mockPrisma.order.create.mockImplementation(async ({ data }: any) => persistedOrder({ ...data }));
    mockPricingService.calculateOrderTotals.mockResolvedValue(pricingResult());
    mockAuditService.logAction.mockResolvedValue(undefined);
    mockOutboxService.write.mockResolvedValue({ id: 'event-1' });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: PricingService, useValue: mockPricingService },
        { provide: AuditService, useValue: mockAuditService },
        { provide: EventEmitter2, useValue: mockEventEmitter },
        { provide: OutboxService, useValue: mockOutboxService },
      ],
    }).compile();
    service = module.get<OrdersService>(OrdersService);
  });

  it('is defined', () => expect(service).toBeDefined());

  describe('canonical create', () => {
    it('validates positive quantities', async () => {
      await expect(service.create('tenant-1', 'user-1', createDto({
        items: [{ productId: 'product-1', productVariantId: 'variant-1', quantity: 0 }],
      }), createContext())).rejects.toThrow(BadRequestException);
    });

    it('fails closed for a missing or cross-store variant', async () => {
      mockPrisma.productVariant.findFirst.mockResolvedValue(null);
      await expect(service.create('tenant-1', 'user-1', createDto(), createContext()))
        .rejects.toThrow(NotFoundException);
    });

    it('fails closed for insufficient inventory without reserving stock', async () => {
      mockPrisma.inventory.findFirst.mockResolvedValue({ id: 'inventory-1', available: 1 });
      await expect(service.create('tenant-1', 'user-1', createDto(), createContext()))
        .rejects.toThrow('Unavailable inventory');
      expect(mockPrisma.inventory.update).not.toHaveBeenCalled();
    });

    it('uses one serializable transaction for pricing, sequence, snapshots, order, and outbox', async () => {
      const result = await service.create('tenant-1', 'user-1', createDto(), createContext());

      expect(result.id).toBe('order-1');
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      expect(mockPricingService.calculateOrderTotals).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 'tenant-1', storeId: 'store-1' }),
        mockPrisma,
      );
      expect(mockPrisma.store.update).toHaveBeenCalledWith({
        where: { id: 'store-1' },
        data: { nextOrderSeq: { increment: 1 } },
        select: { nextOrderSeq: true },
      });
      const data = mockPrisma.order.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        orderSequence: 1001,
        orderNumber: 'ORD-STORE1-001001',
        subtotal: new Prisma.Decimal(200),
        discountTotal: new Prisma.Decimal(0),
        shippingCost: new Prisma.Decimal(50),
        total: new Prisma.Decimal(250),
      });
      expect(data.items.create[0]).toMatchObject({
        productName: 'Immutable Product',
        variantName: 'Large / Black',
        sku: 'SKU-1',
        quantity: 2,
      });
      expect(data.items.create[0].selectedAttributes).toEqual([
        { attributeId: 'attr-color', attributeName: 'Color', valueId: 'value-black', value: 'Black' },
        { attributeId: 'attr-size', attributeName: 'Size', valueId: 'value-l', value: 'L' },
      ]);
      expect(data.shippingSnapshot).toMatchObject({
        deliveryMode: 'HOME', amount: '50.00', currency: 'DZD',
        explicitFreeShipping: false, freeShippingSource: null,
        quoteFingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
      });
      expect(mockOutboxService.write).toHaveBeenCalledWith(mockPrisma, expect.objectContaining({
        eventType: 'order.created.v1', aggregateId: 'order-1',
      }));
      expect(mockAuditService.logAction).toHaveBeenCalledTimes(1);
      expect(mockEventEmitter.emit).toHaveBeenCalledTimes(1);
      expect(result).not.toHaveProperty('checkoutIdempotencyKeyHash');
      expect(result).not.toHaveProperty('shippingSnapshot');
    });

    it('persists the actual coupon discount and reconciled total', async () => {
      mockPrisma.coupon.findFirst.mockResolvedValue({
        id: 'coupon-1', code: 'SAVE20', type: 'FIXED', value: new Prisma.Decimal(20),
      });
      mockPricingService.calculateOrderTotals.mockResolvedValue(pricingResult({
        couponDiscount: 20,
        grandTotal: 230,
        appliedCouponId: 'coupon-1',
      }));
      await service.create('tenant-1', 'user-1', createDto({ couponCode: 'SAVE20' }), createContext());
      const data = mockPrisma.order.create.mock.calls[0][0].data;
      expect(data.discountTotal.toFixed(2)).toBe('20.00');
      expect(data.total.toFixed(2)).toBe('230.00');
      expect(data.discountSnapshot).toEqual({
        version: 1,
        couponId: 'coupon-1',
        code: 'SAVE20',
        type: 'FIXED',
        configuredValue: '20.00',
        appliedAmount: '20.00',
        freeShippingApplied: false,
      });
    });

    it('persists explicit free shipping without treating an accidental zero as free', async () => {
      mockPrisma.coupon.findFirst.mockResolvedValue({
        id: 'coupon-free', code: 'SHIPFREE', type: 'FREE_SHIPPING', value: new Prisma.Decimal(0),
      });
      mockPricingService.calculateOrderTotals.mockResolvedValue(pricingResult({
        shippingCost: 0,
        grandTotal: 200,
        appliedCouponId: 'coupon-free',
        freeShippingApplied: true,
      }));
      await service.create('tenant-1', 'user-1', createDto({ couponCode: 'SHIPFREE' }), createContext());
      expect(mockPrisma.order.create.mock.calls[0][0].data.shippingSnapshot).toMatchObject({
        amount: '0.00', explicitFreeShipping: true, freeShippingSource: 'COUPON',
      });

      mockPricingService.calculateOrderTotals.mockResolvedValue(pricingResult({
        shippingCost: 0, grandTotal: 200, freeShippingApplied: false,
      }));
      await expect(service.create('tenant-1', 'user-1', createDto(), createContext()))
        .rejects.toThrow('explicit free-shipping intent');
    });

    it('rolls back logical success when durable outbox insertion fails', async () => {
      mockOutboxService.write.mockRejectedValue(new Error('outbox failed'));
      await expect(service.create('tenant-1', 'user-1', createDto(), createContext()))
        .rejects.toThrow('outbox failed');
      expect(mockAuditService.logAction).not.toHaveBeenCalled();
      expect(mockEventEmitter.emit).not.toHaveBeenCalled();
    });

    it('does not report success when order persistence fails after sequence allocation', async () => {
      mockPrisma.order.create.mockRejectedValue(new Error('order write failed'));

      await expect(service.create(
        'tenant-1', 'user-1', createDto(), createContext(),
      )).rejects.toThrow('order write failed');

      expect(mockPrisma.store.update).toHaveBeenCalledTimes(1);
      expect(mockOutboxService.write).not.toHaveBeenCalled();
      expect(mockAuditService.logAction).not.toHaveBeenCalled();
      expect(mockEventEmitter.emit).not.toHaveBeenCalled();
    });
  });

  describe('durable idempotency and concurrency', () => {
    const idempotency = {
      keyHash: 'a'.repeat(64),
      requestHash: 'b'.repeat(64),
    };

    it('replays the same scoped committed order without another event', async () => {
      mockPrisma.order.findFirst.mockResolvedValue(persistedOrder({
        checkoutIdempotencyKeyHash: idempotency.keyHash,
        checkoutRequestHash: idempotency.requestHash,
      }));
      const result = await service.create(
        'tenant-1', 'user-1', createDto(), createContext({ checkoutIdempotency: idempotency }),
      );
      expect(result.id).toBe('order-1');
      expect(mockPrisma.order.create).not.toHaveBeenCalled();
      expect(mockPrisma.store.update).not.toHaveBeenCalled();
      expect(mockOutboxService.write).not.toHaveBeenCalled();
      expect(mockEventEmitter.emit).not.toHaveBeenCalled();
    });

    it('rejects the same scoped key with a different request hash', async () => {
      mockPrisma.order.findFirst.mockResolvedValue(persistedOrder({
        checkoutIdempotencyKeyHash: idempotency.keyHash,
        checkoutRequestHash: 'c'.repeat(64),
      }));
      await expect(service.create(
        'tenant-1', 'user-1', createDto(), createContext({ checkoutIdempotency: idempotency }),
      )).rejects.toThrow(ConflictException);
      expect(mockPrisma.order.create).not.toHaveBeenCalled();
    });

    it('uses tenant and store scope for every durable replay lookup', async () => {
      await service.create(
        'tenant-1', 'user-1', createDto(), createContext({ checkoutIdempotency: idempotency }),
      );
      expect(mockPrisma.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: {
          tenantId: 'tenant-1', storeId: 'store-1',
          checkoutIdempotencyKeyHash: idempotency.keyHash,
        },
      }));
    });

    it('does not collide when the same key hash is used for a different store scope', async () => {
      mockPrisma.store.findFirst
        .mockResolvedValueOnce({ id: 'store-1' })
        .mockResolvedValueOnce({ id: 'store-2' });
      mockPrisma.order.create.mockImplementation(async ({ data }: any) => persistedOrder({ ...data }));

      await service.create(
        'tenant-1',
        'user-1',
        createDto(),
        createContext({ checkoutIdempotency: idempotency }),
      );
      await service.create(
        'tenant-1',
        'user-1',
        createDto({ storeId: 'store-2' }),
        createContext({
          checkoutIdempotency: { ...idempotency, requestHash: 'd'.repeat(64) },
        }),
      );

      expect(mockPrisma.order.create).toHaveBeenCalledTimes(2);
      expect(mockPrisma.order.create.mock.calls[0][0].data.checkoutIdempotencyKeyHash)
        .toBe(idempotency.keyHash);
      expect(mockPrisma.order.create.mock.calls[1][0].data.checkoutIdempotencyKeyHash)
        .toBe(idempotency.keyHash);
      expect(mockPrisma.order.findFirst.mock.calls.map((call: any[]) => call[0].where.storeId))
        .toEqual(['store-1', 'store-2']);
    });

    it('retries a serializable conflict with a bounded attempt count', async () => {
      mockPrisma.$transaction
        .mockRejectedValueOnce(Object.assign(new Error('serialization'), { code: 'P2034' }))
        .mockImplementationOnce(async (callback: any) => callback(mockPrisma));
      await service.create('tenant-1', 'user-1', createDto(), createContext());
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(2);
      expect(mockPrisma.order.create).toHaveBeenCalledTimes(1);
    });

    it('creates only one committed order for concurrent equivalent requests', async () => {
      let stored: any = null;
      let successfulCreates = 0;
      mockPrisma.order.findFirst.mockImplementation(async ({ where }: any) => {
        if (!stored) return null;
        if (where.tenantId === stored.tenantId
          && where.storeId === stored.storeId
          && where.checkoutIdempotencyKeyHash === stored.checkoutIdempotencyKeyHash) return stored;
        return null;
      });
      mockPrisma.order.create.mockImplementation(async ({ data }: any) => {
        if (stored) throw Object.assign(new Error('unique'), { code: 'P2002' });
        successfulCreates += 1;
        stored = persistedOrder({ ...data });
        return stored;
      });
      const [first, second] = await Promise.all([
        service.create('tenant-1', 'user-1', createDto(), createContext({ checkoutIdempotency: idempotency })),
        service.create('tenant-1', 'user-1', createDto(), createContext({ checkoutIdempotency: idempotency })),
      ]);
      expect(first.id).toBe(second.id);
      expect(successfulCreates).toBe(1);
      expect(mockOutboxService.write).toHaveBeenCalledTimes(1);
      expect(mockEventEmitter.emit).toHaveBeenCalledTimes(1);
    });
  });

  describe('order numbering', () => {
    it('allocates distinct monotonically increasing numbers for concurrent requests in one store', async () => {
      mockPrisma.store.update
        .mockResolvedValueOnce({ nextOrderSeq: 1001 })
        .mockResolvedValueOnce({ nextOrderSeq: 1002 });
      mockPrisma.order.create.mockImplementation(async ({ data }: any) => persistedOrder({ ...data }));

      await Promise.all([
        service.create('tenant-1', 'user-1', createDto(), createContext()),
        service.create('tenant-1', 'user-1', createDto(), createContext()),
      ]);

      const numbers = mockPrisma.order.create.mock.calls.map((call: any[]) => call[0].data.orderNumber);
      expect(numbers.sort()).toEqual(['ORD-STORE1-001001', 'ORD-STORE1-001002']);
    });

    it('uses independent deterministic sequences for different stores', async () => {
      mockPrisma.store.findFirst
        .mockResolvedValueOnce({ id: 'store-1' })
        .mockResolvedValueOnce({ id: 'store-2' });
      mockPrisma.store.update.mockResolvedValue({ nextOrderSeq: 1001 });
      mockPrisma.order.create.mockImplementation(async ({ data }: any) => persistedOrder({ ...data }));
      await service.create('tenant-1', 'user-1', createDto(), createContext());
      await service.create(
        'tenant-1', 'user-1', createDto({ storeId: 'store-2' }), createContext(),
      );
      const first = mockPrisma.order.create.mock.calls[0][0].data.orderNumber;
      const second = mockPrisma.order.create.mock.calls[1][0].data.orderNumber;
      expect(first).toBe('ORD-STORE1-001001');
      expect(second).toBe('ORD-STORE2-001001');
      expect(first).not.toBe(second);
    });
  });

  describe('read models and legacy compatibility', () => {
    it('returns immutable attributes and prefers canonical shipping mode', async () => {
      mockPrisma.order.findFirst.mockResolvedValue({
        id: 'order-1', storeId: 'store-1', orderNumber: 'ORD-1', status: OrderStatus.CONFIRMED,
        createdAt: new Date('2026-08-15'), updatedAt: new Date('2026-08-15'),
        deliveryType: DeliveryType.OFFICE, subtotal: new Prisma.Decimal(200),
        discountTotal: new Prisma.Decimal(20), shippingCost: new Prisma.Decimal(50),
        total: new Prisma.Decimal(230), currency: 'DZD',
        shippingSnapshot: {
          version: 1, deliveryMode: 'HOME', amount: '50.00', currency: 'DZD',
          quoteFingerprint: 'a'.repeat(64), lines: [],
        },
        customer: null,
        address: {
          customerName: 'Amina', customerPhone: '+213555000000', customerPhone2: null,
          address: '10 Rue', communeId: 'Alger Centre',
          wilaya: { id: 'wilaya-16', code: 16, nameAr: 'Alger', nameFr: 'Alger' },
        },
        items: [{
          id: 'item-1', productId: 'product-1', productVariantId: 'variant-1',
          productName: 'Old Product', variantName: 'Old Variant', sku: 'OLD-SKU',
          selectedAttributes: [{ attributeName: 'Size', value: 'L' }], quantity: 2,
          unitPrice: new Prisma.Decimal(100), totalPrice: new Prisma.Decimal(200), currency: 'DZD',
        }],
        confirmation: { status: 'CONFIRMED' }, fulfillment: null, warehouse: null, shipments: [],
        returns: [{
          id: 'return-1', status: 'RECEIVED', reason: 'Size mismatch', warehouse: null,
          receivedAt: new Date('2026-08-16'), inspectedAt: null, closedAt: null,
          createdAt: new Date('2026-08-16'),
          items: [{
            id: 'return-item-1', orderItemId: 'item-1', quantity: 1, disposition: null,
            orderItem: {
              productName: 'Old Product', variantName: 'Old Variant',
              selectedAttributes: [{ attributeName: 'Size', value: 'L' }], sku: 'OLD-SKU',
            },
          }],
        }],
      });
      const result = await service.findOperationalDetail('tenant-1', 'store-1', 'order-1');
      expect(result.delivery.mode).toBe('HOME');
      expect(result.order.discount).toBe(20);
      expect(result.items[0]).toMatchObject({
        productName: 'Old Product', variantName: 'Old Variant', sku: 'OLD-SKU',
        selectedAttributes: [{ attributeName: 'Size', value: 'L' }],
      });
      expect(result.returns[0].items[0].snapshot).toEqual(expect.objectContaining({
        productName: 'Old Product', variantName: 'Old Variant', sku: 'OLD-SKU',
      }));
    });

    it('tolerates legacy null snapshots and uses the legacy delivery boundary', async () => {
      mockPrisma.order.findFirst.mockResolvedValue({
        id: 'legacy', storeId: 'store-1', orderNumber: 'OLD-1', status: OrderStatus.PENDING,
        createdAt: new Date(), updatedAt: new Date(), deliveryType: DeliveryType.OFFICE,
        subtotal: new Prisma.Decimal(100), discountTotal: new Prisma.Decimal(0),
        shippingCost: new Prisma.Decimal(50), total: new Prisma.Decimal(150), currency: 'DZD',
        shippingSnapshot: null, customer: null, address: null,
        items: [{
          id: 'item-1', productId: null, productVariantId: null, productName: 'Legacy',
          variantName: null, selectedAttributes: null, sku: null, quantity: 1,
          unitPrice: new Prisma.Decimal(100), totalPrice: new Prisma.Decimal(100), currency: 'DZD',
        }],
        confirmation: null, fulfillment: null, warehouse: null, shipments: [], returns: [],
      });
      const result = await service.findOperationalDetail('tenant-1', 'store-1', 'legacy');
      expect(result.delivery.mode).toBe('STOP_DESK');
      expect(result.items[0].selectedAttributes).toEqual([]);
    });

    it('rejects cross-store or cross-tenant order detail', async () => {
      mockPrisma.order.findFirst.mockResolvedValue(null);
      await expect(service.findOperationalDetail('tenant-1', 'store-1', 'foreign'))
        .rejects.toThrow(NotFoundException);
      expect(mockPrisma.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'foreign', tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null },
      }));
    });
  });

  describe('existing operational updates', () => {
    it('releases inventory when cancelled without touching commercial snapshots', async () => {
      mockPrisma.order.findFirst.mockResolvedValue({
        id: 'order-1', status: OrderStatus.CONFIRMED, storeId: 'store-1',
        items: [{ productVariantId: 'variant-1', quantity: 2 }],
      });
      mockPrisma.inventory.findFirst.mockResolvedValue({ id: 'inventory-1' });
      mockPrisma.order.update.mockResolvedValue({ id: 'order-1', status: OrderStatus.CANCELLED, storeId: 'store-1' });
      await service.updateStatus('tenant-1', 'user-1', 'order-1', { status: OrderStatus.CANCELLED });
      expect(mockPrisma.order.update.mock.calls[0][0].data).not.toHaveProperty('shippingSnapshot');
      expect(mockPrisma.order.update.mock.calls[0][0].data).not.toHaveProperty('discountSnapshot');
      expect(mockPrisma.inventory.update).toHaveBeenCalled();
    });

    it('does not make returned stock sellable from legacy status alone', async () => {
      mockPrisma.order.findFirst.mockResolvedValue({
        id: 'order-1', status: OrderStatus.DELIVERED, storeId: 'store-1',
        items: [{ productVariantId: 'variant-1', quantity: 2 }],
      });
      mockPrisma.order.update.mockResolvedValue({ id: 'order-1', status: OrderStatus.RETURNED, storeId: 'store-1' });
      await service.updateStatus('tenant-1', 'user-1', 'order-1', { status: OrderStatus.RETURNED });
      expect(mockPrisma.inventory.update).not.toHaveBeenCalled();
    });
  });
});
