import { Injectable } from '@nestjs/common';
import { PricingModifier } from '../pipeline/pricing-modifier.interface';
import { PricingContext } from '../pipeline/pricing-context';
import { ShippingRateEngine } from '../../shipping/shipping-rate.engine';

@Injectable()
export class ShippingModifier implements PricingModifier {
  name = 'ShippingModifier';
  order = 30;

  constructor(private readonly shippingEngine: ShippingRateEngine) {}

  async apply(context: PricingContext): Promise<PricingContext> {
    // If shipping is already set to 0 (e.g. by FREE_SHIPPING coupon), or no method provided
    if (context.shippingCost === 0 || !context.shippingMethodId) {
      return context;
    }

    // Determine the method (e.g., 'wilaya' or 'flat')
    // In a real application, the shippingMethodId might map to these codes in the DB.
    // For now, we assume shippingMethodId IS the code ('flat' or 'wilaya')
    const methodCode = context.shippingMethodId;

    const cost = await this.shippingEngine.calculateCost(methodCode, {
      tenantId: context.tenantId,
      storeId: context.storeId,
      wilayaId: context.wilayaId,
      subtotal: context.subtotal,
    });

    context.shippingCost = cost;
    
    return context;
  }
}
