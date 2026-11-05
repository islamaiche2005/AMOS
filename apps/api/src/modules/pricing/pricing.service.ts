import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PricingPipeline } from './pipeline/pricing-pipeline';
import { PricingContext, OrderItemContext, StoreShippingPricingContext } from './pipeline/pricing-context';
import { DeliveryType, Prisma } from '@prisma/client';

export interface CalculateTotalsPayload {
  tenantId: string;
  customerId?: string;
  storeId: string;
  items: {
    productId: string;
    productVariantId: string;
    quantity: number;
  }[];
  couponId?: string;
  shippingMethodId?: string;
  wilayaId?: string;
  deliveryType?: DeliveryType;
  storeShippingPricing?: StoreShippingPricingContext;
}

@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pipeline: PricingPipeline,
  ) {}

  async calculateOrderTotals(
    payload: CalculateTotalsPayload,
    transaction?: Prisma.TransactionClient,
  ): Promise<PricingContext> {
    if (!payload.items || payload.items.length === 0) {
      throw new BadRequestException('Order items cannot be empty');
    }

    // 1. Resolve DB Base Prices
    const itemContexts: OrderItemContext[] = [];

    for (const item of payload.items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new BadRequestException('Quantity must be a positive integer');
      }
      const database = transaction ?? this.prisma;
      const variant = await database.productVariant.findFirst({
        where: {
          id: item.productVariantId,
          tenantId: payload.tenantId,
          productId: item.productId,
          isActive: true,
          product: {
            tenantId: payload.tenantId,
            storeId: payload.storeId,
            deletedAt: null,
          },
        },
      });

      if (!variant) {
        throw new NotFoundException(`Variant ${item.productVariantId} not found`);
      }

      const unitPrice = variant.price ? Number(variant.price.toString()) : 0;
      
      itemContexts.push({
        productId: item.productId,
        productVariantId: item.productVariantId,
        quantity: item.quantity,
        unitPrice,
        totalPrice: unitPrice * item.quantity,
        discountAmount: 0,
        finalPrice: unitPrice * item.quantity,
      });
    }

    // 2. Initialize Context
    const initialContext: PricingContext = {
      tenantId: payload.tenantId,
      customerId: payload.customerId,
      storeId: payload.storeId,
      items: itemContexts,
      couponId: payload.couponId,
      shippingMethodId: payload.shippingMethodId,
      wilayaId: payload.wilayaId,
      deliveryType: payload.deliveryType,
      storeShippingPricing: payload.storeShippingPricing,
      
      subtotal: 0,
      shippingCost: 0,
      discountTotal: 0,
      couponDiscount: 0,
      taxTotal: 0,
      grandTotal: 0,
      freeShippingApplied: false,
      
      appliedPromotionIds: [],
    };

    // 3. Execute Pipeline
    const finalContext = await this.pipeline.execute(initialContext, transaction);

    return finalContext;
  }
}
