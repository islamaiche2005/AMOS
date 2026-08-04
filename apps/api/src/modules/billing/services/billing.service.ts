import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PaymentProviderFactory, PaymentProviderType } from '../providers/payment.provider.factory';
import { PricingCalculator } from '../strategies/pricing.calculator';
import { InvoiceStatus, PaymentStatus } from '@prisma/client';

@Injectable()
export class BillingService {
  constructor(
    private prisma: PrismaService,
    private paymentProviderFactory: PaymentProviderFactory,
    private pricingCalculator: PricingCalculator
  ) {}

  async generateInvoice(tenantId: string, subscriptionId: string) {
    // Generate an invoice (Simplified for this example)
    return this.prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.findUnique({
        where: { id: subscriptionId },
        include: { planVersion: { include: { prices: true, features: true } } }
      });
      if (!sub) throw new NotFoundException('Subscription not found');

      // Calculate totals using Strategy pattern
      // Simplified: Just use the first price for demonstration
      const basePrice = sub.planVersion.prices[0];
      const amount = basePrice ? basePrice.amount : 0;

      const invoice = await tx.invoice.create({
        data: {
          number: `INV-${Date.now()}`,
          tenantId,
          subscriptionId,
          subtotal: amount,
          tax: 0,
          total: amount,
          currency: basePrice ? basePrice.currency : 'DZD',
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
          items: {
            create: {
              description: 'Subscription renewal',
              unitAmount: amount,
              totalAmount: amount
            }
          }
        }
      });
      return invoice;
    });
  }

  async processInvoicePayment(invoiceId: string, providerType: PaymentProviderType) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const provider = this.paymentProviderFactory.getProvider(providerType);
    const idempotencyKey = `pay_${invoice.id}_${Date.now()}`;

    // Delegate to the provider (Strategy pattern)
    const result = await provider.processPayment(invoice, invoice.total, invoice.currency, idempotencyKey);

    // Save payment attempt
    await this.prisma.paymentAttempt.create({
      data: {
        invoiceId: invoice.id,
        provider: providerType,
        status: result.status,
        amount: invoice.total,
        currency: invoice.currency,
        transactionReference: result.transactionReference,
        idempotencyKey: result.idempotencyKey,
        failureReason: result.failureReason
      }
    });

    if (result.status === PaymentStatus.PAID) {
      await this.prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          status: InvoiceStatus.PAID,
          paidAt: new Date()
        }
      });
    }

    return result;
  }
}
