import { Test, TestingModule } from '@nestjs/testing';
import { OrdersService } from './orders.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PricingService } from '../pricing/pricing.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';

describe('OrdersService', () => {
  let service: OrdersService;

  const mockPrisma: any = {
    $transaction: jest.fn(async (cb) => cb(mockPrisma)),
    coupon: {
      findFirst: jest.fn(),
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
      mockPrisma.inventory.findFirst.mockResolvedValue({ id: 'i1', availableStock: 0 });
      
      await expect(
        service.create('tenant-1', 'user-1', {
          storeId: 'store-1',
          items: [{ productId: 'p1', productVariantId: 'v1', quantity: 1 }],
        })
      ).rejects.toThrow(BadRequestException);
    });

    it('should create order and reserve inventory successfully', async () => {
      mockPrisma.product.findFirst.mockResolvedValue({ id: 'p1', name: 'Product' });
      mockPrisma.productVariant.findFirst.mockResolvedValue({ id: 'v1', price: new Prisma.Decimal(100) });
      mockPrisma.inventory.findFirst.mockResolvedValue({ id: 'i1', availableStock: 10 });
      mockPrisma.order.create.mockResolvedValue({ id: 'order-1', status: OrderStatus.PENDING });
      mockPrisma.inventory.update.mockResolvedValue({});

      const result = await service.create('tenant-1', 'user-1', {
        storeId: 'store-1',
        items: [{ productId: 'p1', productVariantId: 'v1', quantity: 2 }],
      });

      expect(result).toBeDefined();
      expect(mockPrisma.inventory.update).toHaveBeenCalledWith({
        where: { id: 'i1' },
        data: {
          reservedStock: { increment: 2 },
          availableStock: { decrement: 2 },
        },
      });
      expect(mockPrisma.order.create).toHaveBeenCalled();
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
        status: OrderStatus.PENDING,
        items: [{ productVariantId: 'v1', quantity: 2 }]
      });
      mockPrisma.inventory.findFirst.mockResolvedValue({ id: 'i1' });
      mockPrisma.order.update.mockResolvedValue({ id: 'o1', status: OrderStatus.CANCELLED });

      await service.updateStatus('t1', 'u1', 'o1', { status: OrderStatus.CANCELLED });

      expect(mockPrisma.inventory.update).toHaveBeenCalledWith({
        where: { id: 'i1' },
        data: {
          reservedStock: { decrement: 2 },
          availableStock: { increment: 2 },
        },
      });
    });
  });
});
