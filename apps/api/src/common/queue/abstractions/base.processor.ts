import { WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { JobEnvelope } from '../types/job-envelope.interface';
import { ContextService } from '../../context/context.service';
import { CONTEXT_KEYS } from '../../context/context.constants';

export abstract class BaseProcessor<T> extends WorkerHost {
  protected abstract readonly logger: Logger;
  protected abstract readonly queueName: string;

  /** Subclasses must inject and pass ContextService. */
  protected abstract readonly contextService: ContextService;
  protected abstract readonly clsService: ClsService;

  async process(job: Job<JobEnvelope<T>>): Promise<any> {
    // Wrap the entire job processing inside a CLS context so that
    // ContextService getters work exactly like in an HTTP request.
    return this.clsService.run(async () => {
      const envelope = job.data;

      // Restore the originating HTTP context into this worker's CLS store
      this.contextService.restoreFromEnvelope(envelope);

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
    });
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
  protected onCompleted(job: Job<JobEnvelope<T>>, result: unknown, prev: string): void {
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
