import { Processor } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { BaseProcessor } from '../abstractions/base.processor';
import { JobEnvelope } from '../types/job-envelope.interface';
import { VerificationPayload } from './verification.payload';

@Processor('verification')
export class VerificationProcessor extends BaseProcessor<VerificationPayload> {
  protected readonly logger = new Logger(VerificationProcessor.name);
  protected readonly queueName = 'verification';

  protected async processPayload(
    payload: VerificationPayload,
    envelope: JobEnvelope<VerificationPayload>,
  ): Promise<any> {
    this.logger.log(`Processing verification job. Message: ${payload.message}`);
    
    // Wait briefly
    await new Promise((resolve) => setTimeout(resolve, 500));
    
    this.logger.log(`Verification job processed successfully.`);
    return { success: true, processedAt: new Date() };
  }
}
