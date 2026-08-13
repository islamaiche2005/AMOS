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
        include: expect.objectContaining({
          confirmation: { select: { status: true } },
          fulfillment: { select: { status: true } },
          address: expect.objectContaining({ include: expect.any(Object) }),
        }),
      }));
      expect(mockPrisma.order.count).toHaveBeenCalledWith({
        where: expect.objectContaining({ tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null }),
      });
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
