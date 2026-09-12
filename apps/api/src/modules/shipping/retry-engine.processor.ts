import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { safePersistedErrorMessage } from '../../common/security/safe-persisted-error';

@Processor('shipping-retries')
export class RetryEngineProcessor extends WorkerHost {
  private readonly logger = new Logger(RetryEngineProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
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

      if (
        retryRecord.action === 'CREATE_SHIPMENT' ||
        retryRecord.action === 'SYNC_SHIPMENT'
      ) {
        throw new Error(
          `Legacy ${retryRecord.action} retry is disabled; use the scoped courier-account shipment path`,
        );
      }
    } catch (error: any) {
      this.logger.error(`Retry failed for ${retryRecord.action}: ${safePersistedErrorMessage(error)}`);
      
      const newRetryCount = retryRecord.retryCount + 1;
      const status = newRetryCount >= (job.opts.attempts || 5) ? 'FAILED' : 'PENDING';

      await this.prisma.retryQueue.update({
        where: { id: retryRecord.id },
        data: {
          retryCount: newRetryCount,
          lastError: safePersistedErrorMessage(error),
          lastHttpStatus: error.status || 500,
          status,
        }
      });

      throw error; // Throw so BullMQ knows it failed and handles backoff
    }
  }
}
