import { Module } from '@nestjs/common';
import { PricingService } from './pricing.service';
import { CouponModifier } from './modifiers/coupon.modifier';
import { ShippingModifier } from './modifiers/shipping.modifier';
import { AutomaticPromotionModifier } from './modifiers/automatic-promotion.modifier';
import { ShippingModule } from '../shipping/shipping.module';
import { PRICING_MODIFIER } from './pipeline/pricing-modifier.interface';
import { PricingPipeline } from './pipeline/pricing-pipeline';

@Module({
  imports: [ShippingModule],
  providers: [
    PricingService,
    PricingPipeline,
    AutomaticPromotionModifier,
    CouponModifier,
    ShippingModifier,
    {
      provide: PRICING_MODIFIER,
      useFactory: (
        promo: AutomaticPromotionModifier,
        coupon: CouponModifier,
        shipping: ShippingModifier,
      ) => [promo, coupon, shipping],
      inject: [AutomaticPromotionModifier, CouponModifier, ShippingModifier],
    },
  ],
  exports: [PricingService],
})
export class PricingModule {}
