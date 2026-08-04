import { Injectable } from '@nestjs/common';
import { IPaymentProvider, PaymentResult } from './payment.provider.interface';
import { Invoice, PaymentStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class PaddleProvider implements IPaymentProvider {
  async processPayment(invoice: Invoice, amount: Decimal, currency: string, idempotencyKey: string): Promise<PaymentResult> {
    // In a real implementation, you would call the Paddle API here.
    return {
      status: PaymentStatus.PAID,
      transactionReference: `txn_paddle_mock_${Date.now()}`,
      idempotencyKey
    };
  }

  async refundPayment(transactionReference: string, amount: Decimal): Promise<PaymentResult> {
    return {
      status: PaymentStatus.REFUNDED,
      transactionReference: `re_paddle_mock_${Date.now()}`
    };
  }

  verifyWebhook(payload: any, signature: string): boolean {
    return true;
  }
}
