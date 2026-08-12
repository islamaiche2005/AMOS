import { NotFoundException } from '@nestjs/common';
import { NotificationChannel } from '@prisma/client';
import { NotificationsService } from './notifications.service';

describe('NotificationsService queue security', () => {
  it('queues webhook identifiers without endpoint secrets or payload credentials', async () => {
    const prisma: any = {
      webhookEndpoint: { findFirst: jest.fn().mockResolvedValue({ id: 'endpoint-1' }) },
      webhookDelivery: { create: jest.fn().mockResolvedValue({ id: 'delivery-1' }) },
    };
    const queue: any = { add: jest.fn().mockResolvedValue({ id: 'job-1' }) };
    const service = new NotificationsService(prisma, {} as any, queue);
    await service.processEventForWebhook(
      'tenant-1', 'endpoint-1', 'event-1', { accessToken: 'must-not-queue' }, 'dedupe-1',
    );
    const jobData = queue.add.mock.calls[0][1];
    expect(jobData).toEqual(expect.objectContaining({ deliveryId: 'delivery-1', tenantId: 'tenant-1', channel: NotificationChannel.WEBHOOK }));
    expect(JSON.stringify(jobData)).not.toMatch(/secret|accessToken|must-not-queue/i);
  });
});

describe('NotificationsService ownership security', () => {
  let prisma: any;
  let service: NotificationsService;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(async (callback) => callback(prisma)),
      notification: {
        updateMany: jest.fn(),
        findFirst: jest.fn(),
      },
    };
    service = new NotificationsService(prisma, {} as any, {} as any);
  });

  it('marks only the notification owned by the authenticated tenant and user', async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 1 });
    prisma.notification.findFirst.mockResolvedValue({ id: 'notification-a', readAt: new Date() });

    await expect(
      service.markAsRead('tenant-a', 'user-a', 'notification-a'),
    ).resolves.toMatchObject({ id: 'notification-a' });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { id: 'notification-a', tenantId: 'tenant-a', userId: 'user-a' },
      data: { readAt: expect.any(Date) },
    });
    expect(prisma.notification.findFirst).toHaveBeenCalledWith({
      where: { id: 'notification-a', tenantId: 'tenant-a', userId: 'user-a' },
      include: { deliveries: true },
    });
  });

  it.each([
    ['tenant-b', 'user-a', 'cross-tenant'],
    ['tenant-a', 'user-b', 'wrong-user'],
    ['tenant-a', 'user-a', 'missing'],
  ])('fails safely for %s/%s (%s)', async (tenantId, userId) => {
    prisma.notification.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.markAsRead(tenantId, userId, 'notification-a'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.notification.findFirst).not.toHaveBeenCalled();
  });

  it('bulk mark-read retains tenant and user ownership filters', async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 2 });

    await expect(service.markAllAsRead('tenant-a', 'user-a')).resolves.toEqual({ count: 2 });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { tenantId: 'tenant-a', userId: 'user-a', readAt: null },
      data: { readAt: expect.any(Date) },
    });
  });
});
