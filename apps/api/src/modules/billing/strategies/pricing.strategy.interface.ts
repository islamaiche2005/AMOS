import { Decimal } from '@prisma/client/runtime/library';
import { UsageCounter, PlanPrice, PlanFeature } from '@prisma/client';

export interface PricingContext {
  price: PlanPrice;
  features: PlanFeature[];
  usage: UsageCounter[];
}

export interface IPricingStrategy {
  calculate(context: PricingContext): Decimal;
}
