import { Injectable, Logger, Inject, Optional } from '@nestjs/common';
import { PricingContext } from './pricing-context';
import { PricingModifier, PRICING_MODIFIER } from './pricing-modifier.interface';
import { Prisma } from '@prisma/client';

@Injectable()
export class PricingPipeline {
  private readonly logger = new Logger(PricingPipeline.name);
  private modifiers: PricingModifier[] = [];

  constructor(
    @Optional() @Inject(PRICING_MODIFIER) modifiers: PricingModifier[] = []
  ) {
    // Sort modifiers by their defined order (ascending)
    const mods = Array.isArray(modifiers) ? modifiers : [];
    this.modifiers = [...mods].sort((a, b) => a.order - b.order);
  }

  async execute(
    initialContext: PricingContext,
    transaction?: Prisma.TransactionClient,
  ): Promise<PricingContext> {
    let currentContext = { ...initialContext };
    
    // Initial basic calculation (subtotal)
    currentContext.subtotal = currentContext.items.reduce((sum, item) => {
      // Ensure finalPrice is initialized
      item.finalPrice = item.unitPrice * item.quantity;
      item.discountAmount = 0;
      item.totalPrice = item.finalPrice;
      return sum + item.finalPrice;
    }, 0);
    
    currentContext.grandTotal = currentContext.subtotal;

    for (const modifier of this.modifiers) {
      try {
        currentContext = await modifier.apply(currentContext, transaction);
        
        // Ensure totals are recalculated accurately at each step to prevent negative totals
        this.recalculateGrandTotal(currentContext);
      } catch (error: any) {
        this.logger.error(`Error in pricing modifier ${modifier.name}: ${error.message}`);
        // Optionally fail the pipeline or continue, depending on rule strictness.
        throw error;
      }
    }

    return currentContext;
  }

  private recalculateGrandTotal(context: PricingContext) {
    // Subtotal might have been changed if items were discounted
    context.subtotal = context.items.reduce((sum, item) => sum + item.finalPrice, 0);

    // Grand total is Subtotal + Shipping + Tax - OrderLevelDiscount - Coupon
    context.grandTotal = Math.max(0, context.subtotal + context.shippingCost + context.taxTotal - context.discountTotal - context.couponDiscount);
  }
}
