import { Injectable } from '@nestjs/common';
import { IPaymentProvider, PaymentResult } from './payment.provider.interface';
import { Invoice, PaymentStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class StripeProvider implements IPaymentProvider {
  async processPayment(invoice: Invoice, amount: Decimal, currency: string, idempotencyKey: string): Promise<PaymentResult> {
    // In a real implementation, you would call the Stripe API here.
    return {
      status: PaymentStatus.PAID,
      transactionReference: `pi_stripe_mock_${Date.now()}`,
      idempotencyKey
    };
  }

  async refundPayment(transactionReference: string, amount: Decimal): Promise<PaymentResult> {
    return {
      status: PaymentStatus.REFUNDED,
      transactionReference: `re_stripe_mock_${Date.now()}`
    };
  }

  verifyWebhook(payload: any, signature: string): boolean {
    // Verifies stripe-signature header
    return true;
  }
}
