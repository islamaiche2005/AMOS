import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CapturePaymentDto } from './dto/capture-payment.dto';
import { RefundPaymentDto } from './dto/refund-payment.dto';
import { AdjustPaymentDto } from './dto/adjust-payment.dto';
import { Prisma, PaymentStatus, TransactionType, TransactionDirection, TransactionStatus } from '@prisma/client';
import { PaymentStatusChangedEvent } from './events/payment.events';
import { ManualPaymentProvider } from './providers/manual-payment.provider';
import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
    private manualProvider: ManualPaymentProvider,
    private auditService: AuditService
  ) {}

  async getPaymentByOrder(tenantId: string, orderId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { orderId },
      include: { transactions: { orderBy: { createdAt: 'desc' } } }
    });
    if (!payment || payment.tenantId !== tenantId) throw new NotFoundException('Payment not found');
    return payment;
  }

  async recalculateAggregates(tenantId: string, paymentId: string, txClient?: Prisma.TransactionClient) {
    const client = txClient || this.prisma;
    const payment = await client.payment.findUnique({ where: { id: paymentId } });
    if (!payment || payment.tenantId !== tenantId) throw new NotFoundException('Payment not found');

    const transactions = await client.paymentTransaction.findMany({
      where: { paymentId, status: TransactionStatus.SUCCESS }
    });

    let captured = new Prisma.Decimal(0);
    let refunded = new Prisma.Decimal(0);

    for (const tx of transactions) {
      if (tx.direction === TransactionDirection.IN) captured = captured.add(tx.amount);
      if (tx.direction === TransactionDirection.OUT) refunded = refunded.add(tx.amount);
    }

    const netCaptured = captured.sub(refunded);
    const outstanding = payment.totalAmount.sub(netCaptured);

    let newStatus = payment.status;
    if (netCaptured.equals(0) && captured.equals(0)) newStatus = PaymentStatus.UNPAID;
    else if (netCaptured.gte(payment.totalAmount)) newStatus = PaymentStatus.PAID;
    else if (refunded.gte(captured) && captured.gt(0)) newStatus = PaymentStatus.REFUNDED;
    else if (captured.gt(0)) newStatus = PaymentStatus.PARTIALLY_PAID;

    const oldStatus = payment.status;

    await client.payment.update({
      where: { id: paymentId },
      data: {
        capturedAmount: captured,
        refundedAmount: refunded,
        netCapturedAmount: netCaptured,
        outstandingAmount: outstanding,
        status: newStatus
      }
    });

    if (oldStatus !== newStatus && !txClient) {
      this.eventEmitter.emit('payment.status.changed', new PaymentStatusChangedEvent(tenantId, paymentId, payment.orderId, oldStatus, newStatus));
    }
  }

  async capture(tenantId: string, orderId: string, userId: string, dto: CapturePaymentDto) {
    const payment = await this.getPaymentByOrder(tenantId, orderId);
    
    // We only support manual for now
    const tx = await this.manualProvider.capture(payment.id, new Prisma.Decimal(dto.amount), {
      tenantId, userId, method: dto.method, reference: dto.reference, metadata: dto.metadata
    });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Payments',
      action: 'payments.create',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { transactionId: tx.id, amount: dto.amount, method: dto.method },
      after: tx,
    });

    await this.recalculateAggregates(tenantId, payment.id);
    return tx;
  }

  async refund(tenantId: string, orderId: string, userId: string, dto: RefundPaymentDto) {
    const payment = await this.getPaymentByOrder(tenantId, orderId);
    
    // Validate refund limits
    if (new Prisma.Decimal(dto.amount).gt(payment.netCapturedAmount)) {
      throw new BadRequestException('Refund amount exceeds net captured amount');
    }

    // Creating generic refund not linked to specific original tx for simplicity here, though provider interface supports it
    const tx = await this.prisma.paymentTransaction.create({
      data: {
        tenantId,
        paymentId: payment.id,
        type: TransactionType.REFUND,
        direction: TransactionDirection.OUT,
        method: payment.transactions[0]?.method || 'OTHER', // Fallback
        amount: dto.amount,
        status: TransactionStatus.SUCCESS,
        idempotencyKey: randomUUID(),
        reason: dto.reason,
        notes: dto.notes,
        metadata: dto.metadata,
        createdBy: userId,
      }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Payments',
      action: 'payments.refund',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { transactionId: tx.id, amount: dto.amount, reason: dto.reason },
      after: tx,
    });

    await this.recalculateAggregates(tenantId, payment.id);
    return tx;
  }

  async adjust(tenantId: string, orderId: string, userId: string, dto: AdjustPaymentDto) {
    const payment = await this.getPaymentByOrder(tenantId, orderId);
    
    const tx = await this.prisma.paymentTransaction.create({
      data: {
        tenantId,
        paymentId: payment.id,
        type: dto.type,
        direction: dto.direction,
        method: 'OTHER',
        amount: dto.amount,
        status: TransactionStatus.SUCCESS,
        idempotencyKey: randomUUID(),
        reason: dto.reason,
        notes: dto.notes,
        metadata: dto.metadata,
        createdBy: userId,
      }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Payments',
      action: 'payments.adjust',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { transactionId: tx.id, type: dto.type, direction: dto.direction, amount: dto.amount },
      after: tx,
    });

    await this.recalculateAggregates(tenantId, payment.id);
    return tx;
  }
}