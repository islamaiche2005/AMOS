import { Module } from '@nestjs/common';
import { PlanService } from './services/plan.service';
import { SubscriptionService } from './services/subscription.service';
import { BillingService } from './services/billing.service';
import { UsageService } from './services/usage.service';
import { CouponsService } from './services/coupons.service';
import { PaymentProviderFactory } from './providers/payment.provider.factory';
import { StripeProvider } from './providers/stripe.provider';
import { PaddleProvider } from './providers/paddle.provider';
import { ManualPaymentProvider } from './providers/manual-payment.provider';
import { PricingCalculator } from './strategies/pricing.calculator';
import { FlatPricingStrategy } from './strategies/flat-pricing.strategy';
import { UsagePricingStrategy } from './strategies/usage-pricing.strategy';

@Module({
  providers: [
    PlanService,
    SubscriptionService,
    BillingService,
    UsageService,
    CouponsService,
    PaymentProviderFactory,
    StripeProvider,
    PaddleProvider,
    ManualPaymentProvider,
    PricingCalculator,
    FlatPricingStrategy,
    UsagePricingStrategy,
  ],
  exports: [
    PlanService,
    SubscriptionService,
    BillingService,
    UsageService,
    CouponsService,
  ],
})
export class BillingModule {}
