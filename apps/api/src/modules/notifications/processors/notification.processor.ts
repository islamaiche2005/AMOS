import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProviderRegistryService } from '../channels/provider-registry.service';
import { NotificationChannel, NotificationDeliveryStatus } from '@prisma/client';

@Processor('notifications')
@Injectable()
export class NotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly providerRegistry: ProviderRegistryService,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    const { deliveryType, deliveryId, channel, to, subject, body, providerData, tenantId } = job.data;

    this.logger.log(`Processing ${deliveryType} job for delivery ${deliveryId} via ${channel}`);

    const provider = this.providerRegistry.getDefaultProvider(channel as NotificationChannel);
    
    if (!provider) {
      const errorMsg = `No provider registered for channel ${channel}`;
      this.logger.error(errorMsg);
      await this.updateDeliveryStatus(deliveryType, deliveryId, NotificationDeliveryStatus.FAILED, errorMsg, job.attemptsMade);
      throw new Error(errorMsg);
    }

    try {
      const result = await provider.send({
        to,
        subject,
        html: body,
        text: body,
        data: providerData,
        tenantId,
      });

      if (result.success) {
        await this.updateDeliveryStatus(deliveryType, deliveryId, NotificationDeliveryStatus.SENT, null, job.attemptsMade, result.providerId);
        return { success: true, providerId: result.providerId };
      } else {
        await this.updateDeliveryStatus(deliveryType, deliveryId, NotificationDeliveryStatus.FAILED, result.error || 'Unknown error', job.attemptsMade);
        throw new Error(result.error || 'Unknown error from provider');
      }
    } catch (err) {
      const error = err as Error;
      await this.updateDeliveryStatus(deliveryType, deliveryId, NotificationDeliveryStatus.FAILED, error.message, job.attemptsMade);
      throw error;
    }
  }

  private async updateDeliveryStatus(type: string, deliveryId: string, status: NotificationDeliveryStatus, error: string | null, attempts: number, providerId?: string) {
    try {
      if (type === 'webhook') {
        await this.prisma.webhookDelivery.update({
          where: { id: deliveryId },
          data: {
            status,
            error: error ? error.substring(0, 255) : null,
            attempts,
          },
        });
      } else {
        await this.prisma.notificationDelivery.update({
          where: { id: deliveryId },
          data: {
            status,
            error: error ? error.substring(0, 255) : null,
            attempts,
            providerId,
            sentAt: status === NotificationDeliveryStatus.SENT ? new Date() : null,
          },
        });
      }
    } catch(err) {
      const e = err as Error;
      this.logger.error(`Failed to update delivery status for ${deliveryId}: ${e.message}`);
    }
  }
}
