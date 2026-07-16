import { WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { JobEnvelope } from '../types/job-envelope.interface';

export abstract class BaseProcessor<T> extends WorkerHost {
  protected abstract readonly logger: Logger;
  protected abstract readonly queueName: string;

  async process(job: Job<JobEnvelope<T>>): Promise<any> {
    const envelope = job.data;
    const correlationId = envelope.correlationId;
    const traceId = envelope.metadata?.requestId || 'N/A';
    const tracePrefix = `[Queue:${this.queueName}] [Job:${job.id}] [CorrID:${correlationId}] [Tenant:${envelope.tenantId || 'N/A'}] [TraceID:${traceId}]`;

    this.logger.log(`${tracePrefix} Started processing job type: ${envelope.type}`);

    try {
      const result = await this.processPayload(envelope.payload, envelope);
      return result;
    } catch (error) {
      throw error;
    }
  }

  protected abstract processPayload(payload: T, envelope: JobEnvelope<T>): Promise<any>;

  private getTracePrefix(job?: Job<JobEnvelope<T>>): string {
    if (!job || !job.data) {
      return `[Queue:${this.queueName}] [Job:${job?.id || 'unknown'}]`;
    }
    const envelope = job.data;
    const correlationId = envelope.correlationId || 'N/A';
    const tenantId = envelope.tenantId || 'N/A';
    return `[Queue:${this.queueName}] [Job:${job.id}] [CorrID:${correlationId}] [Tenant:${tenantId}]`;
  }

  @OnWorkerEvent('completed')
  protected onCompleted(job: Job<JobEnvelope<T>>, result: any, prev: string): void {
    const durationMs = job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : 'N/A';
    this.logger.log(`${this.getTracePrefix(job)} Job completed successfully. Duration: ${durationMs}ms`);
  }

  @OnWorkerEvent('failed')
  protected onFailed(job: Job<JobEnvelope<T>> | undefined, error: Error, prev: string): void {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    const durationMs = job && job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : 'N/A';
    this.logger.error(`${this.getTracePrefix(job)} Job failed: ${message}. Duration: ${durationMs}ms`, stack);
  }

  @OnWorkerEvent('stalled')
  protected onStalled(jobId: string, prev: string): void {
    this.logger.warn(`[Queue:${this.queueName}] [Job:${jobId}] Job stalled. Previous state: ${prev}`);
  }
}
