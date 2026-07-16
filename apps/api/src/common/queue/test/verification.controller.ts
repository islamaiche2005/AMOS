import { Controller, Post, Body } from '@nestjs/common';
import { VerificationQueueService } from './verification-queue.service';
import { VerificationPayload } from './verification.payload';
import { JobEnvelope } from '../types/job-envelope.interface';
import { QueuePriority } from '../types/queue-priority.enum';
import { Public } from '../../decorators/public.decorator';
import { CsrfExempt } from '../../decorators/csrf.decorator';

@Controller('queue/test')
export class VerificationController {
  constructor(private readonly queueService: VerificationQueueService) {}

  @Public()
  @CsrfExempt()
  @Post()
  async dispatchTest(@Body() body: { message: string }) {
    const payload: VerificationPayload = {
      message: body.message,
      createdAt: new Date(),
    };
    
    const envelope: JobEnvelope<VerificationPayload> = {
      id: crypto.randomUUID(),
      type: 'verification.job',
      schemaVersion: '1.0',
      correlationId: crypto.randomUUID(),
      priority: QueuePriority.NORMAL,
      createdAt: new Date().toISOString(),
      payload,
      metadata: {
        source: 'verification-endpoint',
      }
    };
    
    const job = await this.queueService.dispatch('verify', envelope);
    
    return {
      success: true,
      jobId: job.id,
      message: 'Verification job dispatched successfully',
    };
  }
}
