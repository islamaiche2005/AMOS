import { Injectable, BadRequestException } from '@nestjs/common';
import { PaymentProvider } from '../interfaces/payment-provider.interface';
import { PrismaService } from '../../../prisma/prisma.service';
import { PaymentTransaction, Prisma, TransactionType, TransactionDirection, TransactionStatus, PaymentMethod } from '@prisma/client';
import { randomUUID } from 'crypto';

@Injectable()
export class ManualPaymentProvider implements PaymentProvider {
  constructor(private readonly prisma: PrismaService) {}

  async capture(paymentId: string, amount: Prisma.Decimal, params: Record<string, any>): Promise<PaymentTransaction> {
    return this.prisma.paymentTransaction.create({
      data: {
        tenantId: params.tenantId,
        paymentId,
        type: TransactionType.CAPTURE,
        direction: TransactionDirection.IN,
        method: params.method || PaymentMethod.CASH,
        amount,
        status: TransactionStatus.SUCCESS, // Manual is immediately successful
        idempotencyKey: randomUUID(),
        reference: params.reference,
        metadata: params.metadata,
        createdBy: params.userId,
      }
    });
  }

  async refund(transactionId: string, amount: Prisma.Decimal, params: Record<string, any>): Promise<PaymentTransaction> {
    const original = await this.prisma.paymentTransaction.findUnique({ where: { id: transactionId } });
    if (!original) throw new BadRequestException('Original transaction not found');
    
    return this.prisma.paymentTransaction.create({
      data: {
        tenantId: original.tenantId,
        paymentId: original.paymentId,
        type: TransactionType.REFUND,
        direction: TransactionDirection.OUT,
        method: original.method,
        amount,
        status: TransactionStatus.SUCCESS,
        idempotencyKey: randomUUID(),
        reason: params.reason,
        notes: params.notes,
        metadata: params.metadata,
        createdBy: params.userId,
      }
    });
  }

  async verify(_transactionId: string): Promise<boolean> {
    return true; // Manual is always verified if it exists
  }
}