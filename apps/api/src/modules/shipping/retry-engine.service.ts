import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RetryEngineService {
  private readonly logger = new Logger(RetryEngineService.name);

  constructor(
    @InjectQueue('shipping-retries') private readonly retryQueue: Queue,
    private readonly prisma: PrismaService,
  ) {}

  async scheduleRetry(entityType: string, entityId: string, action: string, payload: any, error: Error) {
    const correlationId = require('crypto').randomBytes(16).toString('hex');
    
    // Save to database
    const retryRecord = await this.prisma.retryQueue.create({
      data: {
        entityType,
        entityId,
        action,
        payload,
        nextRetryAt: new Date(Date.now() + 5 * 60000), // First retry in 5 minutes
        lastError: error.message,
        correlationId,
      }
    });

    // Enqueue in BullMQ with exponential backoff (e.g. 5 attempts, backoff exponential starting at 5 minutes)
    await this.retryQueue.add('process-retry', { retryRecordId: retryRecord.id }, {
      jobId: correlationId,
      delay: 5 * 60000,
      attempts: 5,
      backoff: {
        type: 'exponential',
        delay: 5 * 60000,
      }
    });

    this.logger.log(`Scheduled retry for ${action} on ${entityType} ${entityId}`);
  }
}
