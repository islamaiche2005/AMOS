import { Processor } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { BaseProcessor } from '../abstractions/base.processor';
import { JobEnvelope } from '../types/job-envelope.interface';
import { VerificationPayload } from './verification.payload';
import { ContextService } from '../../context/context.service';

@Processor('verification')
export class VerificationProcessor extends BaseProcessor<VerificationPayload> {
  protected readonly logger = new Logger(VerificationProcessor.name);
  protected readonly queueName = 'verification';

  constructor(
    protected readonly contextService: ContextService,
    protected readonly clsService: ClsService,
  ) {
    super();
  }

  protected async processPayload(
    payload: VerificationPayload,
    _envelope: JobEnvelope<VerificationPayload>,
  ): Promise<Record<string, unknown>> {
    // Log the correlation ID from the CLS context to prove propagation
    const corrId = this.contextService.getCorrelationId();
    this.logger.log(`Processing verification job. Message: ${payload.message} [ContextCorrID:${corrId}]`);
    
    // Wait briefly
    await new Promise((resolve) => setTimeout(resolve, 500));
    
    this.logger.log(`Verification job processed successfully.`);
    return { success: true, processedAt: new Date() };
  }
}
