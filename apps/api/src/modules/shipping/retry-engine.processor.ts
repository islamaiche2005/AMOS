import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { ShippingManager } from './shipping.manager';
import { CreateShipmentPayload } from './interfaces/shipping-provider.interface';

@Processor('shipping-retries')
export class RetryEngineProcessor extends WorkerHost {
  private readonly logger = new Logger(RetryEngineProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly shippingManager: ShippingManager,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    const { retryRecordId } = job.data;

    const retryRecord = await this.prisma.retryQueue.findUnique({
      where: { id: retryRecordId }
    });

    if (!retryRecord) {
      this.logger.warn(`Retry record ${retryRecordId} not found`);
      return;
    }

    if (retryRecord.status === 'COMPLETED') {
      return; // Already done
    }

    try {
      this.logger.log(`Attempting retry ${retryRecord.retryCount + 1} for ${retryRecord.action}`);

      if (retryRecord.action === 'CREATE_SHIPMENT') {
        const payload = retryRecord.payload as any;
        const tenantId = payload.tenantId;
        const providerId = payload.providerId;
        const createPayload = payload.createPayload as CreateShipmentPayload;

        const result = await this.shippingManager.createShipment(tenantId, providerId, createPayload);
        
        // Success
        await this.prisma.retryQueue.update({
          where: { id: retryRecord.id },
          data: {
            status: 'COMPLETED',
            retryCount: retryRecord.retryCount + 1,
            providerResponse: result as any,
          }
        });
        
        // Also update the shipment status in DB if this was tied to a specific shipment ID
        if (retryRecord.entityType === 'Shipment' && retryRecord.entityId) {
          await this.prisma.shipment.update({
            where: { id: retryRecord.entityId },
            data: {
              status: 'WAITING_PICKUP', // Or created
              packages: {
                updateMany: {
                  where: { shipmentId: retryRecord.entityId },
                  data: {
                    trackingNumber: result.trackingInfo.trackingNumber,
                    labelUrl: result.trackingInfo.labelUrl
                  }
                }
              }
            }
          });
        }
      } else if (retryRecord.action === 'SYNC_SHIPMENT') {
        const payload = retryRecord.payload as any;
        await this.shippingManager.syncShipment(payload.tenantId, payload.providerId, payload.trackingNumber);
        
        await this.prisma.retryQueue.update({
          where: { id: retryRecord.id },
          data: {
            status: 'COMPLETED',
            retryCount: retryRecord.retryCount + 1,
          }
        });
      }
    } catch (error: any) {
      this.logger.error(`Retry failed for ${retryRecord.action}`, error.stack);
      
      const newRetryCount = retryRecord.retryCount + 1;
      const status = newRetryCount >= (job.opts.attempts || 5) ? 'FAILED' : 'PENDING';

      await this.prisma.retryQueue.update({
        where: { id: retryRecord.id },
        data: {
          retryCount: newRetryCount,
          lastError: error.message,
          lastHttpStatus: error.status || 500,
          status,
        }
      });

      throw error; // Throw so BullMQ knows it failed and handles backoff
    }
  }
}
