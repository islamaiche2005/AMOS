import { Test, TestingModule } from '@nestjs/testing';
import { OrdersService } from './orders.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PricingService } from '../pricing/pricing.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma, ShippingPricingDeliveryMode } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('OrdersService', () => {
  let service: OrdersService;

  const mockPrisma: any = {
    $transaction: jest.fn(async (cb) => cb(mockPrisma)),
    coupon: {
      findUnique: jest.fn(),
    },
    product: {
      findFirst: jest.fn(),
    },
    productVariant: {
      findFirst: jest.fn(),
    },
    inventory: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    order: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockPricingService = {
    calculateOrderTotals: jest.fn().mockResolvedValue({
      subtotal: 200,
      shippingCost: 0,
      discountTotal: 0,
      grandTotal: 200,
      appliedCouponId: null,
      items: [],
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: PricingService, useValue: mockPricingService },
        { provide: AuditService, useValue: { logAction: jest.fn() } },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw BadRequestException if quantity <= 0', async () => {
      await expect(
        service.create('tenant-1', 'user-1', {
          storeId: 'store-1',
          items: [{ productId: 'p1', productVariantId: 'v1', quantity: 0 }],
        })
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if product not found', async () => {
      mockPrisma.product.findFirst.mockResolvedValue(null);
      await expect(
        service.create('tenant-1', 'user-1', {
          storeId: 'store-1',
          items: [{ productId: 'p1', productVariantId: 'v1', quantity: 1 }],
        })
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if variant not found', async () => {
      mockPrisma.product.findFirst.mockResolvedValue({ id: 'p1', name: 'Product' });
      mockPrisma.productVariant.findFirst.mockResolvedValue(null);
      await expect(
        service.create('tenant-1', 'user-1', {
          storeId: 'store-1',
          items: [{ productId: 'p1', productVariantId: 'v1', quantity: 1 }],
        })
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if insufficient inventory', async () => {
      mockPrisma.product.findFirst.mockResolvedValue({ id: 'p1', name: 'Product' });
      mockPrisma.productVariant.findFirst.mockResolvedValue({ id: 'v1', price: new Prisma.Decimal(100) });
      mockPrisma.inventory.findFirst.mockResolvedValue({ id: 'i1', available: 0 });
      
      await expect(
        service.create('tenant-1', 'user-1', {
          storeId: 'store-1',
          items: [{ productId: 'p1', productVariantId: 'v1', quantity: 1 }],
        })
      ).rejects.toThrow(BadRequestException);
    });

    it('should create an order after validating inventory without reserving it', async () => {
      mockPrisma.product.findFirst.mockResolvedValue({ id: 'p1', name: 'Product' });
      mockPrisma.productVariant.findFirst.mockResolvedValue({ id: 'v1', price: new Prisma.Decimal(100) });
      mockPrisma.inventory.findFirst.mockResolvedValue({ id: 'i1', available: 10 });
      mockPrisma.order.create.mockResolvedValue({ id: 'order-1', status: OrderStatus.PENDING });
      mockPrisma.inventory.update.mockResolvedValue({});

      const result = await service.create('tenant-1', 'user-1', {
        storeId: 'store-1',
        wilayaId: 'wilaya-16',
        items: [{ productId: 'p1', productVariantId: 'v1', quantity: 2 }],
      }, {
        currency: 'DZD',
        shippingPricing: {
          commune: 'Alger Centre',
          deliveryMode: ShippingPricingDeliveryMode.HOME,
          storeShippingProviderId: 'provider-1',
        },
      });

      expect(result).toBeDefined();
      expect(mockPrisma.inventory.update).not.toHaveBeenCalled();
      expect(mockPrisma.order.create).toHaveBeenCalled();
      expect(mockPricingService.calculateOrderTotals).toHaveBeenCalledWith(expect.objectContaining({
        tenantId: 'tenant-1', storeId: 'store-1', wilayaId: 'wilaya-16',
        storeShippingPricing: {
          commune: 'Alger Centre', deliveryMode: ShippingPricingDeliveryMode.HOME,
          storeShippingProviderId: 'provider-1', currency: 'DZD',
        },
      }));
      expect(mockPrisma.order.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ storeShippingProviderId: 'provider-1' }),
      }));
    });
  });

  describe('findAll', () => {
    it('keeps the explicit store scope and returns operational state projections', async () => {
      mockPrisma.order.findMany.mockResolvedValue([]);
      mockPrisma.order.count.mockResolvedValue(0);

      await service.findAll('tenant-1', { storeId: 'store-1', page: 1, limit: 20 });

      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null }),
        take: 20,
        select: expect.objectContaining({
          confirmation: { select: { status: true } },
          fulfillment: { select: { status: true } },
          address: expect.objectContaining({ select: expect.any(Object) }),
        }),
      }));
      expect(mockPrisma.order.count).toHaveBeenCalledWith({
        where: expect.objectContaining({ tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null }),
      });
    });
  });

  describe('findOperationalDetail', () => {
    it('returns a safe operational projection for the exact tenant/store order', async () => {
      mockPrisma.order.findFirst.mockResolvedValue({
        id: 'order-1', storeId: 'store-1', orderNumber: 'ORD-1', status: OrderStatus.CONFIRMED,
        createdAt: new Date('2026-08-15'), updatedAt: new Date('2026-08-15'),
        deliveryType: 'OFFICE', subtotal: new Prisma.Decimal(2000),
        shippingCost: new Prisma.Decimal(500), total: new Prisma.Decimal(2500), currency: 'DZD',
        customer: { firstName: 'Amina', lastName: 'Test', phonePrimary: '+213555000000', phoneSecondary: null },
        address: {
          customerName: 'Amina Test', customerPhone: '+213555000000', customerPhone2: '+213666000000',
          address: '10 Rue', communeId: 'Alger Centre',
          wilaya: { id: 'wilaya-16', code: 16, nameAr: 'Alger', nameFr: 'Alger' },
          customerPhoneRaw: '0555000000',
        },
        items: [{
          id: 'item-1', productId: 'product-1', productVariantId: 'variant-1', productName: 'Product',
          variantName: 'Blue', sku: 'SKU-1', quantity: 2, unitPrice: new Prisma.Decimal(1000),
          totalPrice: new Prisma.Decimal(2000), currency: 'DZD', costPrice: new Prisma.Decimal(400),
        }],
        confirmation: { status: 'CONFIRMED' },
        fulfillment: { status: 'PICKING', warehouse: { id: 'warehouse-1', name: 'Main', code: 'WH-1' } },
        warehouse: null,
        shipments: [{
          id: 'shipment-1', canonicalStatus: 'WAITING_PICKUP',
          provider: { id: 'provider-1', code: 'MOCK', name: 'Mock' },
          packages: [{ trackingNumber: 'TRK-1', labelUrl: 'private' }],
          createdAt: new Date('2026-08-15'), updatedAt: new Date('2026-08-15'),
          providerRawStatus: 'private-provider-value',
        }],
      });

      const result = await service.findOperationalDetail('tenant-1', 'store-1', 'order-1');

      expect(mockPrisma.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'order-1', tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null },
      }));
      expect(result.delivery.mode).toBe('STOP_DESK');
      expect(result.items[0]).toMatchObject({ unitPrice: 1000, lineTotal: 2000 });
      expect(result.shipment).toMatchObject({ state: 'WAITING_PICKUP', trackingNumber: 'TRK-1' });
      expect(result.items[0]).not.toHaveProperty('costPrice');
      expect(result.shipment).not.toHaveProperty('providerRawStatus');
      expect(result.customer).not.toHaveProperty('email');
    });

    it('rejects cross-store or cross-tenant order detail through one scoped query', async () => {
      mockPrisma.order.findFirst.mockResolvedValue(null);

      await expect(
        service.findOperationalDetail('tenant-1', 'store-1', 'foreign-order'),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'foreign-order', tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null },
      }));
    });
  });

  describe('updateStatus', () => {
    it('should throw NotFoundException if order not found', async () => {
      mockPrisma.order.findFirst.mockResolvedValue(null);
      await expect(
        service.updateStatus('t1', 'u1', 'o1', { status: OrderStatus.CONFIRMED })
      ).rejects.toThrow(NotFoundException);
    });

    it('should release inventory when cancelled', async () => {
      mockPrisma.order.findFirst.mockResolvedValue({
        id: 'o1',
        status: OrderStatus.CONFIRMED,
        items: [{ productVariantId: 'v1', quantity: 2 }]
      });
      mockPrisma.inventory.findFirst.mockResolvedValue({ id: 'i1' });
      mockPrisma.order.update.mockResolvedValue({ id: 'o1', status: OrderStatus.CANCELLED });

      await service.updateStatus('t1', 'u1', 'o1', { status: OrderStatus.CANCELLED });

      expect(mockPrisma.inventory.update).toHaveBeenCalledWith({
        where: { id: 'i1' },
        data: {
          reserved: { decrement: 2 },
          available: { increment: 2 },
        },
      });
    });

    it('does not make inventory sellable when only legacy Order.status becomes RETURNED', async () => {
      mockPrisma.order.findFirst.mockResolvedValue({
        id: 'o1',
        status: OrderStatus.DELIVERED,
        storeId: 'store-1',
        items: [{ productVariantId: 'v1', quantity: 2 }],
      });
      mockPrisma.order.update.mockResolvedValue({
        id: 'o1',
        status: OrderStatus.RETURNED,
        storeId: 'store-1',
      });

      await expect(
        service.updateStatus('t1', 'u1', 'o1', { status: OrderStatus.RETURNED }),
      ).resolves.toMatchObject({ status: OrderStatus.RETURNED });

      expect(mockPrisma.inventory.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.inventory.update).not.toHaveBeenCalled();
      expect(mockPrisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: OrderStatus.RETURNED,
            returnedAt: expect.any(Date),
          }),
        }),
      );
    });
  });
});
