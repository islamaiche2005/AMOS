import { Injectable } from '@nestjs/common';
import { PricingModifier } from '../pipeline/pricing-modifier.interface';
import { PricingContext } from '../pipeline/pricing-context';
import { ShippingRateEngine } from '../../shipping/shipping-rate.engine';
import { Prisma } from '@prisma/client';

@Injectable()
export class ShippingModifier implements PricingModifier {
  name = 'ShippingModifier';
  order = 30;

  constructor(private readonly shippingEngine: ShippingRateEngine) {}

  async apply(
    context: PricingContext,
    transaction?: Prisma.TransactionClient,
  ): Promise<PricingContext> {
    if (context.storeShippingPricing) {
      const resolutionContext = {
        tenantId: context.tenantId,
        storeId: context.storeId,
        items: context.items.map((item) => ({
          productId: item.productId,
          productVariantId: item.productVariantId,
          quantity: item.quantity,
        })),
        wilayaId: context.wilayaId ?? '',
        commune: context.storeShippingPricing.commune,
        deliveryMode: context.storeShippingPricing.deliveryMode,
        storeShippingProviderId: context.storeShippingPricing.storeShippingProviderId,
        currency: context.storeShippingPricing.currency,
      };
      const resolution = transaction
        ? await this.shippingEngine.resolveStorePricing(resolutionContext, transaction)
        : await this.shippingEngine.resolveStorePricing(resolutionContext);
      context.shippingResolution = resolution;
      if (!context.freeShippingApplied) context.shippingCost = resolution.amount.toNumber();
      return context;
    }

    if (context.freeShippingApplied) return context;

    if (!context.shippingMethodId) return context;

    // Determine the method (e.g., 'wilaya' or 'flat')
    // In a real application, the shippingMethodId might map to these codes in the DB.
    // For now, we assume shippingMethodId IS the code ('flat' or 'wilaya')
    const methodCode = context.shippingMethodId;

    const cost = await this.shippingEngine.calculateCost(methodCode, {
      tenantId: context.tenantId,
      storeId: context.storeId,
      wilayaId: context.wilayaId,
      deliveryType: context.deliveryType,
      subtotal: context.subtotal,
    });

    context.shippingCost = cost;
    
    return context;
  }
}
