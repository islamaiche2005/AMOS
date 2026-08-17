import { PricingContext } from './pricing-context';
import { Prisma } from '@prisma/client';

export const PRICING_MODIFIER = 'PRICING_MODIFIER';

export interface PricingModifier {
  name: string;
  order: number; // Used to sort execution order (e.g. Promotions=10, Coupons=20, Shipping=30)
  apply(context: PricingContext, transaction?: Prisma.TransactionClient): Promise<PricingContext>;
}
