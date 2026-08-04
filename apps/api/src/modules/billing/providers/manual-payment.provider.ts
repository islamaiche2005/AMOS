import { Injectable } from '@nestjs/common';
import { IPaymentProvider, PaymentResult } from './payment.provider.interface';
import { Invoice, PaymentStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class ManualPaymentProvider implements IPaymentProvider {
  async processPayment(invoice: Invoice, amount: Decimal, currency: string, idempotencyKey: string): Promise<PaymentResult> {
    // Manual payments are PENDING until an admin approves them
    return {
      status: PaymentStatus.UNPAID,
      transactionReference: `manual_${Date.now()}`,
      idempotencyKey
    };
  }

  async refundPayment(transactionReference: string, amount: Decimal): Promise<PaymentResult> {
    return {
      status: PaymentStatus.REFUNDED,
      transactionReference: `manual_refund_${Date.now()}`
    };
  }

  verifyWebhook(payload: any, signature: string): boolean {
    return false; // Manual payments don't use webhooks
  }
}
