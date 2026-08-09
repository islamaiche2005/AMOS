import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CommunicationEngineService } from './communication-engine.service';
import { OrderStatus, NotificationChannel, NotificationDeliveryStatus } from '@prisma/client';

@Injectable()
export class CommunicationService {
  private readonly logger = new Logger(CommunicationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: CommunicationEngineService,
  ) {}

  async getDelayedOrders(tenantId: string, limit: number, offset: number, filters: any = {}) {
    const storeSettings = await this.prisma.store.findFirst({
      where: { tenantId, isActive: true },
      select: { settings: true, id: true }
    });

    const settings = storeSettings?.settings as any || {};
    const delayRules = settings.communication?.delayRules || { defaultHours: 48, providers: {} };
    const defaultThresholdMs = delayRules.defaultHours * 60 * 60 * 1000;

    // Fetch potential delayed orders.
    // In a real production system, this would be a complex SQL query.
    // For MVP, we'll fetch open orders and filter in memory, or use a basic date filter on Prisma.
    // Let's filter in DB for createdAt < (now - defaultThresholdMs) just to prune the dataset.
    
    const potentialOrders = await this.prisma.order.findMany({
      where: {
        tenantId,
        status: { in: [OrderStatus.CONFIRMED, OrderStatus.PROCESSING, OrderStatus.PACKED, OrderStatus.READY_TO_SHIP, OrderStatus.IN_TRANSIT, OrderStatus.SHIPPED] },
        deletedAt: null,
      },
      include: {
        customer: true,
        storeShippingProvider: {
          include: { shippingProvider: true }
        },
        shipments: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });

    const now = new Date().getTime();
    
    // Map with last notification
    const orderIds = potentialOrders.map((o: any) => o.id);
    const notifications = await this.prisma.notification.findMany({
      where: {
        tenantId,
        data: { path: ['orderId'], equals: orderIds.length > 0 ? undefined : 'noop' } // Optimization: fetch all notifications, but we'll fetch them individually for MVP or just rely on a raw query.
      }
    });
    // Actually Prisma json filtering for IN array is complex, let's fetch eventLogs.
    const recentEventLogs = await this.prisma.eventLog.findMany({
      where: {
        tenantId,
        eventName: 'communication.prepared',
      },
      orderBy: { createdAt: 'desc' }
    });

    const delayedOrders = [];

    for (const order of potentialOrders) {
      let thresholdMs = defaultThresholdMs;
      
      const shippingProviderId = (order.storeShippingProvider as any)?.shippingProviderId;
      if (shippingProviderId && delayRules.providers && delayRules.providers[shippingProviderId]) {
        thresholdMs = delayRules.providers[shippingProviderId] * 60 * 60 * 1000;
      }

      // Check delay
      // If shipped, check shippedAt. If not, check confirmedAt or createdAt
      let referenceTime = order.createdAt.getTime();
      if (order.status === OrderStatus.IN_TRANSIT || order.status === OrderStatus.SHIPPED) {
        if (order.shippedAt) referenceTime = order.shippedAt.getTime();
        else if (order.shipments[0]) referenceTime = order.shipments[0].createdAt.getTime();
      } else {
        if (order.confirmedAt) referenceTime = order.confirmedAt.getTime();
      }

      const elapsedMs = now - referenceTime;
      const isDelayed = elapsedMs > thresholdMs;

      if (isDelayed) {
        // Find last notification
        const lastLog = recentEventLogs.find((log: any) => (log.payload as any)?.orderId === order.id);
        
        delayedOrders.push({
          ...order,
          delayHours: Math.floor(elapsedMs / (1000 * 60 * 60)),
          lastNotification: lastLog ? lastLog.createdAt : null,
          lastTemplateCode: lastLog ? (lastLog.payload as any)?.templateCode : null,
        });
      }
    }

    // Apply pagination
    const total = delayedOrders.length;
    const paginated = delayedOrders.slice(offset, offset + limit);

    return {
      items: paginated,
      total,
      limit,
      offset
    };
  }

  async previewMessage(tenantId: string, orderId: string, templateId: string) {
    const template = await this.prisma.notificationTemplate.findFirst({
      where: { id: templateId, tenantId }
    });
    
    if (!template) throw new Error('Template not found');

    return this.engine.generateMessage(tenantId, orderId, template.code);
  }

  async markNotified(tenantId: string, userId: string, orderId: string, templateId: string, force: boolean = false) {
    const template = await this.prisma.notificationTemplate.findFirst({
      where: { id: templateId, tenantId }
    });
    if (!template) throw new Error('Template not found');

    const order = await this.prisma.order.findFirst({
      where: { id: orderId, tenantId }
    });
    if (!order) throw new Error('Order not found');

    // Duplicate prevention
    const storeSettings = await this.prisma.store.findFirst({
      where: { tenantId, isActive: true },
      select: { settings: true }
    });
    const cooldownHours = (storeSettings?.settings as any)?.communication?.duplicateCooldownHours || 24;
    const cooldownMs = cooldownHours * 60 * 60 * 1000;

    const lastLog = await this.prisma.eventLog.findFirst({
      where: {
        tenantId,
        eventName: 'communication.prepared',
        createdAt: { gte: new Date(Date.now() - cooldownMs) }
      },
      orderBy: { createdAt: 'desc' }
    });

    if (lastLog && (lastLog.payload as any)?.orderId === orderId && (lastLog.payload as any)?.templateCode === template.code && !force) {
      throw new Error(`Notification recently prepared. Cooldown active (${cooldownHours}h). Use force flag to override.`);
    }

    // Record EventLog
    const event = await this.prisma.eventLog.create({
      data: {
        tenantId,
        eventName: 'communication.prepared',
        source: 'communication_center',
        payload: {
          orderId,
          customerId: order.customerId,
          templateCode: template.code,
          templateId: template.id,
          employeeId: userId
        }
      }
    });

    // Record Notification
    const notification = await this.prisma.notification.create({
      data: {
        tenantId,
        title: `Communication Prepared: ${template.name}`,
        message: 'A communication message was generated.',
        eventId: event.id,
        data: {
          orderId,
          customerId: order.customerId,
          channel: template.code.startsWith('whatsapp') ? 'whatsapp' : (template.code.startsWith('sms') ? 'sms' : 'webhook')
        }
      }
    });

    // Record Delivery
    await this.prisma.notificationDelivery.create({
      data: {
        notificationId: notification.id,
        channel: NotificationChannel.WEBHOOK, // Storing as webhook internally
        status: NotificationDeliveryStatus.PENDING,
      }
    });

    return { success: true, eventId: event.id };
  }
}
