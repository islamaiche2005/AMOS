import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { ManualPaymentProvider } from './providers/manual-payment.provider';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, ManualPaymentProvider],
  exports: [PaymentsService],
})
export class PaymentsModule {}