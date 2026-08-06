import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../../prisma/prisma.service';
import { AccountingEventDispatcher } from '../services/accounting-event-dispatcher.service';
import { DocumentReferenceType } from '@prisma/client';
import { FinanceMvpService } from '../services/finance-mvp.service';

@Injectable()
export class ShippingEventListener {
  private readonly logger = new Logger(ShippingEventListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly accountingDispatcher: AccountingEventDispatcher,
    private readonly financeMvp: FinanceMvpService,
  ) {}

  @OnEvent('shipment.delivered')
  async handleShipmentDelivered(payload: { shipmentId: string; tenantId: string; orderId: string }) {
    this.logger.log(`Received shipment.delivered for order ${payload.orderId}`);
    try {
      await this.dispatchAccountingEvent(payload, 'ORDER_DELIVERED');
    } catch (e: any) {
      this.logger.warn(`Failed accounting event dispatch (ledger missing rule): ${e.message}`);
    }
    await this.financeMvp.processOrderFinance(payload.tenantId, payload.orderId, 'DELIVERED');
  }

  @OnEvent('shipment.returned')
  async handleShipmentReturned(payload: { shipmentId: string; tenantId: string; orderId: string }) {
    this.logger.log(`Received shipment.returned for order ${payload.orderId}`);
    try {
      await this.dispatchAccountingEvent(payload, 'ORDER_RETURNED');
    } catch (e: any) {
      this.logger.warn(`Failed accounting event dispatch (ledger missing rule): ${e.message}`);
    }
    await this.financeMvp.processOrderFinance(payload.tenantId, payload.orderId, 'RETURNED');
  }

  @OnEvent('shipment.cancelled')
  async handleShipmentCancelled(payload: { shipmentId: string; tenantId: string; orderId: string }) {
    this.logger.log(`Received shipment.cancelled for order ${payload.orderId}`);
    await this.dispatchAccountingEvent(payload, 'ORDER_CANCELLED');
  }

  @OnEvent('shipment.failed')
  async handleShipmentFailed(payload: { shipmentId: string; tenantId: string; orderId: string }) {
    this.logger.log(`Received shipment.failed for order ${payload.orderId}`);
    await this.dispatchAccountingEvent(payload, 'ORDER_FAILED');
  }

  private async dispatchAccountingEvent(
    payload: { shipmentId: string; tenantId: string; orderId: string },
    eventType: string
  ) {
    const { orderId, tenantId } = payload;
    
    const order = await this.prisma.order.findUnique({
      where: { id: orderId, tenantId },
      include: {
        items: {
          include: {
            productVariant: true,
          }
        }
      }
    });

    if (!order) {
      this.logger.warn(`Order ${orderId} not found for accounting dispatch`);
      return;
    }

    // Calculate COGS
    let cogs = 0;
    for (const item of order.items) {
      const unitCogs = Number(item.productVariant?.costPrice) || 0;
      cogs += unitCogs * item.quantity;
    }

    const accountingPayload = {
      TOTAL_AMOUNT: Number(order.total),
      SUBTOTAL: Number(order.subtotal),
      TAX: Number(order.tax),
      SHIPPING_COST: Number(order.shippingCost),
      COGS: cogs,
    };

    await this.accountingDispatcher.dispatchEvent(
      tenantId,
      eventType,
      new Date(),
      DocumentReferenceType.ORDER,
      order.id,
      order.orderNumber,
      accountingPayload,
      `Shipping event: ${eventType} for Order ${order.orderNumber}`,
      order.currency
    );
    this.logger.log(`Successfully dispatched ${eventType} for order ${orderId}`);
  }
}
