import { Invoice, PaymentAttempt, PaymentStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

export interface PaymentResult {
  status: PaymentStatus;
  transactionReference?: string;
  failureReason?: string;
  idempotencyKey?: string;
}

export interface IPaymentProvider {
  /**
   * Process a payment for a specific invoice
   */
  processPayment(invoice: Invoice, amount: Decimal, currency: string, idempotencyKey: string): Promise<PaymentResult>;
  
  /**
   * Refund an existing transaction
   */
  refundPayment(transactionReference: string, amount: Decimal): Promise<PaymentResult>;
  
  /**
   * Verify an incoming webhook signature for this provider
   */
  verifyWebhook(payload: any, signature: string): boolean;
}
