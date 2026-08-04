import { Injectable } from '@nestjs/common';
import { IPricingStrategy, PricingContext } from './pricing.strategy.interface';
import { FlatPricingStrategy } from './flat-pricing.strategy';
import { UsagePricingStrategy } from './usage-pricing.strategy';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class PricingCalculator {
  constructor(
    private flatStrategy: FlatPricingStrategy,
    private usageStrategy: UsagePricingStrategy
  ) {}

  /**
   * Determine which strategy to use based on the context and calculate price
   */
  calculatePrice(context: PricingContext): Decimal {
    const hasMeteredFeatures = context.features.some(f => f.value === 'METERED'); // Simplified logic
    
    let strategy: IPricingStrategy;
    if (hasMeteredFeatures) {
      strategy = this.usageStrategy;
    } else {
      strategy = this.flatStrategy;
    }

    return strategy.calculate(context);
  }
}
