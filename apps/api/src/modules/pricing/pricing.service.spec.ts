import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DeliveryType, Prisma } from '@prisma/client';
import { PricingService } from './pricing.service';

describe('PricingService', () => {
  const prisma = { productVariant: { findFirst: jest.fn() } };
  const pipeline = { execute: jest.fn() };
  const service = new PricingService(prisma as any, pipeline as any);
  const payload = {
    tenantId: 'tenant-1',
    storeId: 'store-1',
    items: [{ productId: 'product-1', productVariantId: 'variant-1', quantity: 2 }],
    shippingMethodId: 'wilaya',
    wilayaId: 'wilaya-16',
    deliveryType: DeliveryType.HOME,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.productVariant.findFirst.mockResolvedValue({
      id: 'variant-1',
      price: new Prisma.Decimal(1200),
    });
    pipeline.execute.mockImplementation(async (context) => ({
      ...context,
      subtotal: context.items.reduce((sum: number, item: any) => sum + item.totalPrice, 0),
      grandTotal: context.items.reduce((sum: number, item: any) => sum + item.totalPrice, 0),
    }));
  });

  it('uses the canonical server-side variant price', async () => {
    const result = await service.calculateOrderTotals(payload);
    expect(result.subtotal).toBe(2400);
    expect(result.items[0].unitPrice).toBe(1200);
  });

  it('scopes variant pricing to tenant, store, product, and active records', async () => {
    await service.calculateOrderTotals(payload);
    expect(prisma.productVariant.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'variant-1',
        tenantId: 'tenant-1',
        productId: 'product-1',
        isActive: true,
        product: {
          tenantId: 'tenant-1',
          storeId: 'store-1',
          deletedAt: null,
        },
      },
    });
  });

  it('fails closed for a cross-store or invalid variant', async () => {
    prisma.productVariant.findFirst.mockResolvedValue(null);
    await expect(service.calculateOrderTotals(payload)).rejects.toThrow(NotFoundException);
  });

  it('rejects non-positive quantities before pricing', async () => {
    await expect(service.calculateOrderTotals({
      ...payload,
      items: [{ ...payload.items[0], quantity: 0 }],
    })).rejects.toThrow(BadRequestException);
  });

  it('propagates canonical delivery mode to server shipping pricing', async () => {
    const result = await service.calculateOrderTotals(payload);
    expect(result.deliveryType).toBe(DeliveryType.HOME);
    expect(result.shippingMethodId).toBe('wilaya');
  });

  it('uses the supplied transaction for variant reads and the pricing pipeline', async () => {
    const tx = {
      productVariant: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'variant-1',
          price: new Prisma.Decimal(1200),
        }),
      },
    } as any;

    await service.calculateOrderTotals(payload, tx);

    expect(tx.productVariant.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.productVariant.findFirst).not.toHaveBeenCalled();
    expect(pipeline.execute).toHaveBeenCalledWith(expect.any(Object), tx);
  });
});
