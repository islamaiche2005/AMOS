import { Injectable } from '@nestjs/common';
import { IPricingStrategy, PricingContext } from './pricing.strategy.interface';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class FlatPricingStrategy implements IPricingStrategy {
  calculate(context: PricingContext): Decimal {
    // Flat pricing simply returns the base amount of the plan price
    return context.price.amount;
  }
}
