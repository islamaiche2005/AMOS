import { Module } from '@nestjs/common';
import { CheckoutController } from './checkout.controller';
import { CheckoutService } from './checkout.service';
import { OrdersModule } from '../orders/orders.module';
import { AlgeriaCommercePackModule } from '../algeria-commerce-pack/algeria-commerce-pack.module';

@Module({
  imports: [OrdersModule, AlgeriaCommercePackModule],
  controllers: [CheckoutController],
  providers: [CheckoutService],
  exports: [CheckoutService],
})
export class CheckoutModule {}
