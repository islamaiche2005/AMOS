import { PaymentTransaction, Prisma } from '@prisma/client';

export interface PaymentProvider {
  capture(paymentId: string, amount: Prisma.Decimal, params: Record<string, any>): Promise<PaymentTransaction>;
  refund(transactionId: string, amount: Prisma.Decimal, params: Record<string, any>): Promise<PaymentTransaction>;
  verify(transactionId: string): Promise<boolean>;
}