import { Controller, Post, Body } from '@nestjs/common';
import { VerificationQueueService } from './verification-queue.service';
import { VerificationPayload } from './verification.payload';
import { JobEnvelope } from '../types/job-envelope.interface';
import { QueuePriority } from '../types/queue-priority.enum';
import { Public } from '../../decorators/public.decorator';
import { CsrfExempt } from '../../decorators/csrf.decorator';
import { ContextService } from '../../context/context.service';

@Controller('queue/test')
export class VerificationController {
  constructor(
    private readonly queueService: VerificationQueueService,
    private readonly contextService: ContextService,
  ) {}

  @Public()
  @CsrfExempt()
  @Post()
  async dispatchTest(@Body() body: { message: string }) {
    const payload: VerificationPayload = {
      message: body.message,
      createdAt: new Date(),
    };

    // Pull correlationId and requestId from the HTTP context
    const correlationId = this.contextService.getCorrelationId() ?? crypto.randomUUID();
    const requestId = this.contextService.getRequestId() ?? crypto.randomUUID();
    
    const envelope: JobEnvelope<VerificationPayload> = {
      id: crypto.randomUUID(),
      type: 'verification.job',
      schemaVersion: '1.0',
      correlationId,
      tenantId: this.contextService.getTenantId(),
      storeId: this.contextService.getStoreId(),
      userId: this.contextService.getUserId(),
      priority: QueuePriority.NORMAL,
      createdAt: new Date().toISOString(),
      payload,
      metadata: {
        source: 'verification-endpoint',
        requestId,
      },
    };
    
    const job = await this.queueService.dispatch('verify', envelope);
    
    return {
      success: true,
      jobId: job.id,
      correlationId,
      message: 'Verification job dispatched successfully',
    };
  }
}
