import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { NotificationChannel, User } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    @InjectQueue('notifications') private readonly notificationsQueue: Queue,
  ) {}

  async processEventForUser(tenantId: string, userId: string, channel: NotificationChannel, eventId: string, subject: string, body: string, idempotencyKey: string) {
    // 1. Check user preferences
    const pref = await this.prisma.notificationPreference.findUnique({
      where: {
        tenantId_userId_channel: { tenantId, userId, channel },
      },
    });

    if (pref && !pref.enabled) {
      this.logger.debug(`User ${userId} disabled channel ${channel}, skipping.`);
      return;
    }

    // 2. Create notification record
    const notification = await this.prisma.notification.create({
      data: {
        tenantId,
        userId,
        title: subject,
        message: body,
        eventId,
      },
    });

    // 3. Create delivery record
    const delivery = await this.prisma.notificationDelivery.create({
      data: {
        notificationId: notification.id,
        channel,
        idempotencyKey,
      },
    });

    // 4. Enqueue
    let to = userId; // Fallback
    if (channel === NotificationChannel.EMAIL) {
      const user = await this.prisma.user.findUnique({ where: { id: userId }});
      if (user) to = user.email;
    }

    await this.notificationsQueue.add(
      'send',
      {
        deliveryType: 'user',
        deliveryId: delivery.id,
        tenantId,
        channel,
        to,
        subject,
        body,
      },
      {
        jobId: idempotencyKey,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: true,
      },
    );
  }

  async processEventForWebhook(tenantId: string, endpointId: string, eventId: string, payload: any, idempotencyKey: string) {
    const endpoint = await this.prisma.webhookEndpoint.findUnique({ where: { id: endpointId } });
    if (!endpoint || !endpoint.isActive) return;

    const delivery = await this.prisma.webhookDelivery.create({
      data: {
        webhookEndpointId: endpointId,
        eventId,
        idempotencyKey,
      },
    });

    await this.notificationsQueue.add(
      'send',
      {
        deliveryType: 'webhook',
        deliveryId: delivery.id,
        tenantId,
        channel: NotificationChannel.WEBHOOK,
        to: endpoint.url,
        providerData: {
          secret: endpoint.secret,
          eventPayload: payload,
          event: eventId,
        },
      },
      {
        jobId: idempotencyKey,
        attempts: 5,
        backoff: { type: 'exponential', delay: 10000 },
        removeOnComplete: true,
      },
    );
  }

  // --- End-User APIs ---

  async getMyNotifications(tenantId: string, userId: string, take = 50, skip = 0) {
    return this.prisma.notification.findMany({
      where: { tenantId, userId },
      orderBy: { createdAt: 'desc' },
      take,
      skip,
      include: { deliveries: true },
    });
  }

  async getUnreadCount(tenantId: string, userId: string) {
    return this.prisma.notification.count({
      where: { tenantId, userId, readAt: null },
    });
  }

  async markAsRead(tenantId: string, userId: string, notificationId: string) {
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: new Date() },
    });
  }

  async markAllAsRead(tenantId: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: { tenantId, userId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  // --- Admin APIs (Retry/Resend with Audit) ---

  async retryDelivery(tenantId: string, deliveryId: string, type: 'user' | 'webhook', currentUser: User) {
    // This triggers a fresh queue add for a failed delivery without modifying idempotency key (bullmq will run it if previous failed and removed from queue, but to be safe we can use a new jobId or rely on bullmq)
    let channel: NotificationChannel;
    let to: string;
    let subject = '';
    let body = '';
    let providerData = null;

    if (type === 'webhook') {
      const delivery = await this.prisma.webhookDelivery.findUniqueOrThrow({ where: { id: deliveryId }, include: { webhookEndpoint: true, event: true }});
      channel = NotificationChannel.WEBHOOK;
      to = delivery.webhookEndpoint.url;
      providerData = {
        secret: delivery.webhookEndpoint.secret,
        eventPayload: delivery.event.payload,
        event: delivery.event.eventName,
      };
    } else {
      const delivery = await this.prisma.notificationDelivery.findUniqueOrThrow({ where: { id: deliveryId }, include: { notification: true }});
      channel = delivery.channel;
      subject = delivery.notification.title;
      body = delivery.notification.message;
      const targetUserId = delivery.notification.userId;
      if (!targetUserId) throw new Error('Notification has no target user');
      const user = await this.prisma.user.findUnique({ where: { id: targetUserId }});
      to = channel === NotificationChannel.EMAIL ? user?.email || targetUserId : targetUserId;
    }

    const job = await this.notificationsQueue.add(
      'send',
      {
        deliveryType: type,
        deliveryId,
        tenantId,
        channel,
        to,
        subject,
        body,
        providerData,
      },
      {
        attempts: 1, // Manual retry gets 1 attempt
        removeOnComplete: true,
      },
    );

    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Delivery.Retry',
      entityType: type === 'webhook' ? 'WebhookDelivery' : 'NotificationDelivery',
      entityId: deliveryId,
      metadata: { jobId: job.id },
    });

    return { success: true, jobId: job.id };
  }

  async resendNotification(tenantId: string, notificationId: string, currentUser: User) {
    const notification = await this.prisma.notification.findUniqueOrThrow({
      where: { id: notificationId },
      include: { deliveries: true },
    });

    for (const delivery of notification.deliveries) {
      await this.retryDelivery(tenantId, delivery.id, 'user', currentUser);
    }

    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Notification.Resend',
      entityType: 'Notification',
      entityId: notificationId,
    });

    return { success: true };
  }
}
