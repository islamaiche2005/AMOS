import { Injectable, BadRequestException } from '@nestjs/common';
import { ShippingCalculator, ShippingCalculationPayload } from './calculators/shipping-calculator.interface';
import { FlatRateCalculator } from './calculators/flat-rate.calculator';
import { WilayaCalculator } from './calculators/wilaya.calculator';
import { ShippingPricingEngine } from './pricing/shipping-pricing.engine';
import {
  ShippingPricingResolution,
  ShippingPricingResolutionContext,
} from './pricing/shipping-pricing.types';
import { Prisma } from '@prisma/client';

@Injectable()
export class ShippingRateEngine {
  private calculators: Map<string, ShippingCalculator> = new Map();

  constructor(
    private readonly flatRateCalculator: FlatRateCalculator,
    private readonly wilayaCalculator: WilayaCalculator,
    private readonly pricingEngine: ShippingPricingEngine,
  ) {
    this.register('flat', this.flatRateCalculator);
    this.register('wilaya', this.wilayaCalculator);
  }

  register(methodCode: string, calculator: ShippingCalculator) {
    this.calculators.set(methodCode, calculator);
  }

  async calculateCost(methodCode: string, payload: ShippingCalculationPayload): Promise<number> {
    const calculator = this.calculators.get(methodCode);
    if (!calculator) {
      throw new BadRequestException(`Shipping method '${methodCode}' is not supported`);
    }

    return await calculator.calculate(payload);
  }

  resolveStorePricing(
    context: ShippingPricingResolutionContext,
    transaction?: Prisma.TransactionClient,
  ): Promise<ShippingPricingResolution> {
    return this.pricingEngine.resolve(context, transaction);
  }
}
