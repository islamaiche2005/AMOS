import { Injectable } from '@nestjs/common';
import { PricingModifier } from '../pipeline/pricing-modifier.interface';
import { PricingContext } from '../pipeline/pricing-context';

@Injectable()
export class AutomaticPromotionModifier implements PricingModifier {
  name = 'AutomaticPromotionModifier';
  order = 10;

  async apply(context: PricingContext): Promise<PricingContext> {
    // Future implementation: Fetch active promotions from DB
    // Evaluate conditions (e.g. min items, specific category)
    // Apply discounts and update context.discountTotal
    // Push applied promotion IDs to context.appliedPromotionIds

    return context;
  }
}
