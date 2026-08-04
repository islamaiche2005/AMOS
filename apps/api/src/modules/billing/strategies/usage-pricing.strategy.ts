import { Injectable } from '@nestjs/common';
import { IPricingStrategy, PricingContext } from './pricing.strategy.interface';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class UsagePricingStrategy implements IPricingStrategy {
  calculate(context: PricingContext): Decimal {
    let totalAmount = new Decimal(0);
    
    // In a real implementation, we would map the usage counters against metered feature prices
    // For now, it simply adds up all the quantities * a fixed rate or relies on the base amount
    totalAmount = totalAmount.add(context.price.amount);

    return totalAmount;
  }
}
