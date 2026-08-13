import { Module } from '@nestjs/common';
import { AlgeriaCommercePackModule } from '../algeria-commerce-pack/algeria-commerce-pack.module';
import { OperationalStatesModule } from '../operational-states/operational-states.module';
import { ConfirmationCenterController } from './confirmation-center.controller';
import { ConfirmationCenterService } from './confirmation-center.service';

@Module({
  imports: [OperationalStatesModule, AlgeriaCommercePackModule],
  controllers: [ConfirmationCenterController],
  providers: [ConfirmationCenterService],
  exports: [ConfirmationCenterService],
})
export class ConfirmationCenterModule {}
