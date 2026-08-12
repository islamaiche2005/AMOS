import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class FinanceMvpService {
  private readonly logger = new Logger(FinanceMvpService.name);

  constructor(private readonly prisma: PrismaService) {}

  async processOrderFinance(tenantId: string, orderId: string, financeStatus: 'DELIVERED' | 'RETURNED') {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId, tenantId },
      include: {
        items: {
          include: {
            productVariant: true,
          }
        },
        store: true,
      }
    });

    if (!order) return;

    // Calculate basic costs
    let productCost = 0;
    for (const item of order.items) {
      const unitCogs = Number(item.productVariant?.costPrice) || 0;
      productCost += unitCogs * item.quantity;
    }

    const shippingCost = Number(order.shippingCost || 0);

    // Get store settings for packaging and confirmation costs
    const settings: any = order.store.settings || {};
    const packagingCost = Number(settings.packagingCost || 0);
    const confirmationCost = Number(settings.confirmationCost || 0);

    // Keep advertising cost if it exists
    const existingFinancial = await this.prisma.orderFinancial.findFirst({
      where: { orderId, order: { tenantId } }
    });
    const advertisingCost = Number(existingFinancial?.advertisingCost || 0);

    let revenue = 0;
    let netProfit = 0;

    if (financeStatus === 'DELIVERED') {
      revenue = Number(order.total);
      netProfit = revenue - productCost - shippingCost - packagingCost - confirmationCost - advertisingCost;
    } else if (financeStatus === 'RETURNED') {
      // If returned, revenue is 0. 
      // Product cost is 0 since product comes back.
      // We still lose shipping, packaging, confirmation, and advertising.
      revenue = 0;
      productCost = 0;
      netProfit = revenue - productCost - shippingCost - packagingCost - confirmationCost - advertisingCost;
    }

    await this.prisma.orderFinancial.upsert({
      where: { orderId },
      create: {
        orderId,
        productCost,
        shippingCost,
        packagingCost,
        confirmationCost,
        advertisingCost,
        netProfit,
        grossProfit: revenue - productCost,
      },
      update: {
        productCost,
        shippingCost,
        packagingCost,
        confirmationCost,
        netProfit,
        grossProfit: revenue - productCost,
      }
    });

    this.logger.log(`Processed finance record for order ${orderId}, status ${financeStatus}`);
  }

  async getSummary(tenantId: string) {
    // Only fetch for orders that are DELIVERED or RETURNED (have a financial record)
    const financials = await this.prisma.orderFinancial.findMany({
      where: { order: { tenantId } },
      include: { order: true }
    });

    // In MVP, we deduce the finance status from the netProfit or revenue.
    // If revenue > 0, it means it was delivered and not returned.
    
    let totalRevenue = 0;
    let totalProductCost = 0;
    let totalShippingCost = 0;
    let totalPackagingCost = 0;
    let totalConfirmationCost = 0;
    let totalAdvertisingCost = 0;
    let netProfit = 0;

    for (const record of financials) {
      const isDelivered = (record.grossProfit && Number(record.grossProfit) > 0) || Number(record.netProfit) > 0;
      
      if (isDelivered) {
        totalRevenue += Number(record.order.total);
        totalProductCost += Number(record.productCost);
      }
      
      totalShippingCost += Number(record.shippingCost);
      totalPackagingCost += Number(record.packagingCost);
      totalConfirmationCost += Number(record.confirmationCost);
      totalAdvertisingCost += Number(record.advertisingCost);
      netProfit += Number(record.netProfit);
    }

    return {
      revenue: totalRevenue,
      expenses: {
        productCost: totalProductCost,
        shippingCost: totalShippingCost,
        packagingCost: totalPackagingCost,
        confirmationCost: totalConfirmationCost,
        advertisingCost: totalAdvertisingCost,
      },
      netProfit,
    };
  }

  async getTransactions(tenantId: string, skip = 0, take = 50) {
    const financials = await this.prisma.orderFinancial.findMany({
      where: { order: { tenantId } },
      include: {
        order: {
          include: { customer: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    });

    const total = await this.prisma.orderFinancial.count({
      where: { order: { tenantId } }
    });

    const items = financials.map(f => {
      // If productCost > 0 and revenue > 0, we can deduce it's DELIVERED
      const isDelivered = (f.grossProfit && Number(f.grossProfit) > 0) || Number(f.netProfit) > 0;
      const revenue = isDelivered ? Number(f.order.total) : 0;
      
      return {
        id: f.id,
        orderId: f.orderId,
        orderNumber: f.order.orderNumber,
        date: f.createdAt,
        type: 'ORDER',
        customer: f.order.customer ? {
          id: f.order.customer.id,
          firstName: f.order.customer.firstName,
          lastName: f.order.customer.lastName,
          phone: f.order.customer.phonePrimary
        } : null,
        amount: Number(f.netProfit),
        revenue,
        productCost: Number(f.productCost),
        shippingCost: Number(f.shippingCost),
        packagingCost: Number(f.packagingCost),
        confirmationCost: Number(f.confirmationCost),
        advertisingCost: Number(f.advertisingCost),
        status: isDelivered ? 'COMPLETED' : 'REVERSED',
      };
    });

    return { items, total };
  }

  async updateStoreSettings(tenantId: string, payload: { packagingCost: number; confirmationCost: number }) {
    const store = await this.prisma.store.findFirst({ where: { tenantId } });
    if (!store) throw new NotFoundException('Store not found');

    const settings = (store.settings as any) || {};
    settings.packagingCost = payload.packagingCost;
    settings.confirmationCost = payload.confirmationCost;

    return this.prisma.store.update({
      where: { id: store.id },
      data: { settings }
    });
  }

  async updateAdvertisingCost(tenantId: string, orderId: string, amount: number) {
    return this.prisma.$transaction(async (tx) => {
      const financial = await tx.orderFinancial.findFirst({
        where: { orderId, order: { tenantId } },
      });
      if (!financial) {
        throw new NotFoundException('Financial record not found for this order. It must be delivered first.');
      }

      const netProfit = Number(financial.netProfit) + Number(financial.advertisingCost) - amount;
      const updated = await tx.orderFinancial.updateMany({
        where: { id: financial.id, orderId, order: { tenantId } },
        data: { advertisingCost: amount, netProfit },
      });
      if (updated.count !== 1) {
        throw new NotFoundException('Financial record not found for this order. It must be delivered first.');
      }

      const result = await tx.orderFinancial.findFirst({
        where: { id: financial.id, orderId, order: { tenantId } },
      });
      if (!result) {
        throw new NotFoundException('Financial record not found for this order. It must be delivered first.');
      }
      return result;
    });
  }
}
