import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { OrderStatus } from '@prisma/client';

@Injectable()
export class CustomersListener {
  private readonly logger = new Logger(CustomersListener.name);

  constructor(private readonly prisma: PrismaService) {}

  @OnEvent('order.updated')
  async handleOrderUpdated(payload: any) {
    const { tenantId, customerId } = payload.order;
    if (!customerId) return;

    try {
      await this.recalculateCustomerStats(tenantId, customerId);
    } catch (error) {
      this.logger.error(`Failed to recalculate stats for customer ${customerId}:`, error);
    }
  }

  @OnEvent('order.created')
  async handleOrderCreated(payload: any) {
    const { tenantId, customerId } = payload.order;
    if (!customerId) return;

    try {
      await this.recalculateCustomerStats(tenantId, customerId);
    } catch (error) {
      this.logger.error(`Failed to recalculate stats for customer ${customerId}:`, error);
    }
  }

  private async recalculateCustomerStats(tenantId: string, customerId: string) {
    const orders = await this.prisma.order.findMany({
      where: { tenantId, customerId, deletedAt: null },
      select: { status: true, total: true },
    });

    const orderCount = orders.length;
    const successfulOrders = orders.filter((o) => o.status === OrderStatus.DELIVERED);
    const returnedOrders = orders.filter((o) => o.status === OrderStatus.RETURNED);
    const cancelledOrders = orders.filter((o) => o.status === OrderStatus.CANCELLED);

    const totalSpent = successfulOrders.reduce((sum, order) => {
      return sum + Number(order.total.toString());
    }, 0);

    const deliveryRate = orderCount > 0 ? (successfulOrders.length / orderCount) * 100 : 0;

    await this.prisma.customer.update({
      where: { id: customerId },
      data: {
        orderCount,
        successfulOrders: successfulOrders.length,
        returnedOrders: returnedOrders.length,
        cancelledOrders: cancelledOrders.length,
        totalSpent,
        deliveryRate,
      },
    });

    this.logger.log(`Recalculated stats for customer ${customerId}`);
  }
}
