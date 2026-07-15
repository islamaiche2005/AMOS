import { Module } from '@nestjs/common';
import { ShippingProvidersController } from './shipping-providers/shipping-providers.controller';
import { ShippingProvidersService } from './shipping-providers/shipping-providers.service';
import { ShippingRatesController } from './shipping-rates/shipping-rates.controller';
import { ShippingRatesService } from './shipping-rates/shipping-rates.service';
import { ShipmentsController } from './shipments/shipments.controller';
import { ShipmentsService } from './shipments/shipments.service';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [OrdersModule],
  controllers: [ShippingProvidersController, ShippingRatesController, ShipmentsController],
  providers: [ShippingProvidersService, ShippingRatesService, ShipmentsService]
})
export class ShippingModule {}
