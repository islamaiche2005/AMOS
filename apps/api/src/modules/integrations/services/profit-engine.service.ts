import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class ProfitEngineService {
  private readonly logger = new Logger(ProfitEngineService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Recalculates the OrderFinancial ledger for a given order.
   * This is called initially when an order is created, and subsequently
   * whenever attribution costs (e.g., Meta spends) change.
   */
  async recalculateOrderProfit(orderId: string, triggerUserId?: string): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        attribution: true,
        financials: true,
      },
    });

    if (!order) return;

    // Retrieve marketing cost if we have attribution
    let advertisingCost = 0;
    if (order.attribution && order.attribution.adId) {
      // Find the daily spend for the order's creation date and the attributed Ad
      const orderDate = new Date(order.createdAt);
      orderDate.setUTCHours(0, 0, 0, 0);

      const spendRecord = await this.prisma.marketingSpend.findFirst({
        where: {
          tenantId: order.tenantId,
          date: orderDate,
          OR: [
            { adId: order.attribution.adId },
            { ad: { tenantId: order.tenantId, providerEntityId: order.attribution.adId } }
          ]
        },
      });
      
      // Calculate CPA (Cost Per Acquisition) - simple approximation for the day
      if (spendRecord && spendRecord.purchases > 0) {
        advertisingCost = Number(spendRecord.spend) / spendRecord.purchases;
      }
    }

    // Product Cost (COGS) - this should theoretically come from order items, simplified here
    const productCost = 0; // TODO: Sum of order.items[].productVariant.cost
    
    // Other costs
    const shippingCost = Number(order.shippingCost || 0);
    const discount = Number(order.discountTotal || 0);
    const tax = Number(order.tax || 0);
    
    // Calculate gateway fees (e.g., 2% for credit card, 0 for COD)
    const gatewayFees = order.paymentStatus === 'PAID' ? Number(order.total) * 0.02 : 0; 

    // For AMOS, mostly COD, return cost matters on returned orders
    const returnCost = order.status === 'RETURNED' ? shippingCost * 1.5 : 0; // Example formula
    
    const confirmationCost = 50; // Example fixed DZD confirmation center cost

    const totalRevenue = Number(order.total);
    const grossProfit = totalRevenue - productCost - discount;
    const netProfit = grossProfit - shippingCost - advertisingCost - gatewayFees - tax - returnCost - confirmationCost;
    
    const marginPercentage = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
    const contributionMargin = grossProfit - advertisingCost;

    const previousValues = order.financials ? { ...order.financials } : {};

    const newFinancials = {
      productCost,
      packagingCost: 0,
      confirmationCost,
      shippingCost,
      returnCost,
      advertisingCost,
      discount,
      gatewayFees,
      taxes: tax,
      refunds: 0,
      netProfit,
      grossProfit,
      marginPercentage,
      contributionMargin,
    };

    await this.prisma.orderFinancial.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        ...newFinancials,
      },
      update: {
        ...newFinancials,
      },
    });

    // Write audit log
    await this.prisma.recalculationAudit.create({
      data: {
        tenantId: order.tenantId,
        targetType: 'ORDER',
        targetId: order.id,
        previousValues: previousValues,
        newValues: newFinancials,
        reason: 'Automated Recalculation',
        userId: triggerUserId,
        formulaVersion: '1.0',
      },
    });

    this.logger.debug(`Recalculated profit for order ${orderId}. Net: ${netProfit}`);
  }
}
