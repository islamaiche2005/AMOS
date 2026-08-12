import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { NotificationChannel, User } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import { sanitizeSensitiveData } from '../../../common/security/sensitive-data-sanitizer';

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
      sanitizeSensitiveData({
        deliveryType: 'user',
        deliveryId: delivery.id,
        tenantId,
        channel,
        to,
        subject,
        body,
      }),
      {
        jobId: idempotencyKey,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: true,
      },
    );
  }

  async processEventForWebhook(tenantId: string, endpointId: string, eventId: string, payload: any, idempotencyKey: string) {
    const endpoint = await this.prisma.webhookEndpoint.findFirst({
      where: { id: endpointId, tenantId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (!endpoint) return;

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
        eventId,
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
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.notification.updateMany({
        where: { id: notificationId, tenantId, userId },
        data: { readAt: new Date() },
      });
      if (updated.count !== 1) {
        throw new NotFoundException('Notification not found');
      }

      const notification = await tx.notification.findFirst({
        where: { id: notificationId, tenantId, userId },
        include: { deliveries: true },
      });
      if (!notification) {
        throw new NotFoundException('Notification not found');
      }
      return notification;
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
      const delivery = await this.prisma.webhookDelivery.findFirst({
        where: { id: deliveryId, webhookEndpoint: { tenantId } },
        include: { webhookEndpoint: true, event: true },
      });
      if (!delivery) throw new Error('Webhook delivery not found in tenant scope');
      channel = NotificationChannel.WEBHOOK;
      to = '';
    } else {
      const delivery = await this.prisma.notificationDelivery.findFirst({
        where: { id: deliveryId, notification: { tenantId } },
        include: { notification: true },
      });
      if (!delivery) throw new Error('Notification delivery not found in tenant scope');
      channel = delivery.channel;
      subject = delivery.notification.title;
      body = delivery.notification.message;
      const targetUserId = delivery.notification.userId;
      if (!targetUserId) throw new Error('Notification has no target user');
      const user = await this.prisma.user.findUnique({ where: { id: targetUserId }});
      to = channel === NotificationChannel.EMAIL ? user?.email || targetUserId : targetUserId;
    }

    const jobData = type === 'webhook'
      ? { deliveryType: type, deliveryId, tenantId, channel }
      : { deliveryType: type, deliveryId, tenantId, channel, to, subject, body, providerData };
    const job = await this.notificationsQueue.add(
      'send',
      sanitizeSensitiveData(jobData),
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
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, tenantId },
      include: { deliveries: true },
    });
    if (!notification) throw new Error('Notification not found in tenant scope');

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
