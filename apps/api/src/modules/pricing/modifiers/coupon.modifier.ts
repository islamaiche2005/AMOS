import { Injectable, BadRequestException } from '@nestjs/common';
import { PricingModifier } from '../pipeline/pricing-modifier.interface';
import { PricingContext } from '../pipeline/pricing-context';
import { PrismaService } from '../../../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class CouponModifier implements PricingModifier {
  name = 'CouponModifier';
  order = 20;

  constructor(private prisma: PrismaService) {}

  async apply(
    context: PricingContext,
    transaction?: Prisma.TransactionClient,
  ): Promise<PricingContext> {
    if (!context.couponId) {
      return context;
    }

    const database = transaction ?? this.prisma;
    const coupon = await database.coupon.findFirst({
      where: {
        id: context.couponId,
        tenantId: context.tenantId,
        OR: [{ storeId: null }, { storeId: context.storeId }],
      },
    });

    if (!coupon || coupon.tenantId !== context.tenantId || !coupon.isActive) {
      throw new BadRequestException(`Coupon is invalid or inactive`);
    }

    const now = new Date();
    if (coupon.startDate && coupon.startDate > now) {
      throw new BadRequestException(`Coupon is not yet active`);
    }
    if (coupon.endDate && coupon.endDate < now) {
      throw new BadRequestException(`Coupon has expired`);
    }

    if (coupon.minOrderAmount && context.subtotal < Number(coupon.minOrderAmount)) {
      throw new BadRequestException(`Coupon requires a minimum order amount of ${coupon.minOrderAmount}`);
    }

    // Check usage limits
    if (coupon.usageLimit) {
      const usageCount = await database.couponUsage.count({
        where: { couponId: coupon.id },
      });
      if (usageCount >= coupon.usageLimit) {
        throw new BadRequestException(`Coupon usage limit reached`);
      }
    }

    if (coupon.perCustomerLimit && context.customerId) {
      const customerUsageCount = await database.couponUsage.count({
        where: { couponId: coupon.id, customerId: context.customerId },
      });
      if (customerUsageCount >= coupon.perCustomerLimit) {
        throw new BadRequestException(`You have reached the usage limit for this coupon`);
      }
    }

    // Apply the discount
    const couponValue = Number(coupon.value);
    let discountAmount = 0;

    if (coupon.type === 'PERCENTAGE') {
      discountAmount = context.subtotal * (couponValue / 100);
      if (coupon.maxDiscount && discountAmount > Number(coupon.maxDiscount)) {
        discountAmount = Number(coupon.maxDiscount);
      }
    } else if (coupon.type === 'FIXED') {
      discountAmount = couponValue;
    } else if (coupon.type === 'FREE_SHIPPING') {
      context.shippingCost = 0;
      context.freeShippingApplied = true;
    }

    context.couponDiscount = discountAmount;
    context.appliedCouponId = coupon.id;

    return context;
  }
}
