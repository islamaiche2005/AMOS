import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class CouponsService {
  constructor(private prisma: PrismaService) {}

  async redeemCoupon(couponCode: string, tenantId: string, invoiceId: string, redeemedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      const coupon = await tx.coupon.findFirst({ where: { code: couponCode, tenantId } });
      if (!coupon) throw new BadRequestException('Invalid coupon code');
      
      const usageCount = await tx.couponUsage.count({ where: { couponId: coupon.id } });
      if (coupon.usageLimit && usageCount >= coupon.usageLimit) throw new BadRequestException('Coupon limit reached');
      if (coupon.endDate && coupon.endDate < new Date()) throw new BadRequestException('Coupon expired');

      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!invoice) throw new BadRequestException('Invoice not found');

      // Simplified calculation (Assume FIXED discount for this mock)
      let amountSaved = new Decimal(0);
      if (coupon.type === 'FIXED') {
        amountSaved = coupon.value;
      } else if (coupon.type === 'PERCENTAGE') {
        amountSaved = invoice.subtotal.mul(coupon.value).div(100);
      }

      const redemption = await tx.couponRedemption.create({
        data: {
          couponId: coupon.id,
          tenantId,
          invoiceId,
          redeemedBy,
          amountSaved
        }
      });

      return redemption;
    });
  }
}
