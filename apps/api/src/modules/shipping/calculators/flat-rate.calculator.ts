import { Injectable } from '@nestjs/common';
import { ShippingCalculator, ShippingCalculationPayload } from './shipping-calculator.interface';

@Injectable()
export class FlatRateCalculator implements ShippingCalculator {
  name = 'FlatRateCalculator';

  async calculate(_payload: ShippingCalculationPayload): Promise<number> {
    // In a real implementation, this might fetch the flat rate from store settings
    return 500; // default 500 DZD
  }
}
