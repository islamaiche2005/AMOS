import { WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { JobEnvelope } from '../types/job-envelope.interface';

export abstract class BaseProcessor<T> extends WorkerHost {
  protected abstract readonly logger: Logger;

  async process(job: Job<JobEnvelope<T>>): Promise<any> {
    const envelope = job.data;
    const correlationId = envelope.correlationId;
    const traceId = envelope.metadata?.requestId || 'N/A';
    const tracePrefix = `[CorrID:${correlationId}] [TraceID:${traceId}] [Job:${job.id}]`;

    this.logger.log(`${tracePrefix} Started processing job type: ${envelope.type}`);

    try {
      const result = await this.processPayload(envelope.payload, envelope);
      this.logger.log(`${tracePrefix} Job completed successfully.`);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(`${tracePrefix} Job failed: ${message}`, stack);
      throw error;
    }
  }

  protected abstract processPayload(payload: T, envelope: JobEnvelope<T>): Promise<any>;

  protected onCompleted(job: Job<JobEnvelope<T>>, result: any): void {
    // Only prepare handler, register later via @OnWorkerEvent
  }

  protected onFailed(job: Job<JobEnvelope<T>>, error: Error): void {
    // Only prepare handler, register later via @OnWorkerEvent
  }
}
