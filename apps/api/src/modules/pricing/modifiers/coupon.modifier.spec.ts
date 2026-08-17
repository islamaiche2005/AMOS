import { BadRequestException } from '@nestjs/common';
import { DiscountType, Prisma } from '@prisma/client';
import { CouponModifier } from './coupon.modifier';

describe('CouponModifier', () => {
  const prisma = {
    coupon: { findFirst: jest.fn() },
    couponUsage: { count: jest.fn() },
  };
  const modifier = new CouponModifier(prisma as any);
  const coupon = (overrides: Record<string, unknown> = {}) => ({
    id: 'coupon-1',
    tenantId: 'tenant-1',
    storeId: 'store-1',
    code: 'SAVE10',
    type: DiscountType.FIXED,
    value: new Prisma.Decimal(100),
    isActive: true,
    startDate: null,
    endDate: null,
    minOrderAmount: null,
    maxDiscount: null,
    usageLimit: null,
    perCustomerLimit: null,
    ...overrides,
  });
  const context = (overrides: Record<string, unknown> = {}): any => ({
    tenantId: 'tenant-1',
    storeId: 'store-1',
    customerId: 'customer-1',
    couponId: 'coupon-1',
    items: [],
    subtotal: 1000,
    shippingCost: 500,
    discountTotal: 0,
    couponDiscount: 0,
    taxTotal: 0,
    grandTotal: 1500,
    appliedPromotionIds: [],
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.coupon.findFirst.mockResolvedValue(coupon());
    prisma.couponUsage.count.mockResolvedValue(0);
  });

  it('applies the configured fixed discount in tenant/store scope', async () => {
    const result = await modifier.apply(context());

    expect(result.couponDiscount).toBe(100);
    expect(result.appliedCouponId).toBe('coupon-1');
    expect(prisma.coupon.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'coupon-1',
        tenantId: 'tenant-1',
        OR: [{ storeId: null }, { storeId: 'store-1' }],
      },
    });
  });

  it('applies percentage discounts with the configured maximum', async () => {
    prisma.coupon.findFirst.mockResolvedValue(coupon({
      type: DiscountType.PERCENTAGE,
      value: new Prisma.Decimal(25),
      maxDiscount: new Prisma.Decimal(200),
    }));

    expect((await modifier.apply(context())).couponDiscount).toBe(200);
  });

  it('marks server-authorized free shipping explicitly', async () => {
    prisma.coupon.findFirst.mockResolvedValue(coupon({
      type: DiscountType.FREE_SHIPPING,
      value: new Prisma.Decimal(0),
    }));

    const result = await modifier.apply(context());

    expect(result.shippingCost).toBe(0);
    expect(result.freeShippingApplied).toBe(true);
    expect(result.couponDiscount).toBe(0);
  });

  it('fails closed for a coupon outside tenant/store scope', async () => {
    prisma.coupon.findFirst.mockResolvedValue(null);

    await expect(modifier.apply(context())).rejects.toThrow(BadRequestException);
  });

  it('uses the transaction client for coupon and usage reads', async () => {
    const tx = {
      coupon: { findFirst: jest.fn().mockResolvedValue(coupon({ usageLimit: 5 })) },
      couponUsage: { count: jest.fn().mockResolvedValue(0) },
    } as any;

    await modifier.apply(context(), tx);

    expect(tx.coupon.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.couponUsage.count).toHaveBeenCalledTimes(1);
    expect(prisma.coupon.findFirst).not.toHaveBeenCalled();
  });

  it('does not mutate pricing when no coupon is selected', async () => {
    const withoutCoupon = context({ couponId: undefined });

    await expect(modifier.apply(withoutCoupon)).resolves.toBe(withoutCoupon);
    expect(prisma.coupon.findFirst).not.toHaveBeenCalled();
  });
});
