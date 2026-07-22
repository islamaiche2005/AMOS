import { Module } from '@nestjs/common';
import { FlatRateCalculator } from './calculators/flat-rate.calculator';
import { WilayaCalculator } from './calculators/wilaya.calculator';
import { ShippingEngine } from './shipping.engine';

@Module({
  imports: [],
  controllers: [],
  providers: [FlatRateCalculator, WilayaCalculator, ShippingEngine],
  exports: [ShippingEngine],
})
export class ShippingModule {}
