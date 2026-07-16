import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { BaseQueueService } from '../abstractions/base-queue.service';
import { VerificationPayload } from './verification.payload';

@Injectable()
export class VerificationQueueService extends BaseQueueService<VerificationPayload> {
  constructor(@InjectQueue('verification') queue: Queue) {
    super(queue);
  }
}
