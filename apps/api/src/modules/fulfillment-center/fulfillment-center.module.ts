import { Module } from '@nestjs/common';
import { OperationalStatesModule } from '../operational-states/operational-states.module';
import { ShippingModule } from '../shipping/shipping.module';
import { FulfillmentCenterController } from './fulfillment-center.controller';
import { FulfillmentCenterService } from './fulfillment-center.service';

@Module({
  imports: [OperationalStatesModule, ShippingModule],
  controllers: [FulfillmentCenterController],
  providers: [FulfillmentCenterService],
  exports: [FulfillmentCenterService],
})
export class FulfillmentCenterModule {}
