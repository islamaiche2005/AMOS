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
