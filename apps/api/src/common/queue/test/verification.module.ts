import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { VerificationQueueService } from './verification-queue.service';
import { VerificationProcessor } from './verification.processor';
import { VerificationController } from './verification.controller';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'verification',
    }),
  ],
  controllers: [VerificationController],
  providers: [VerificationQueueService, VerificationProcessor],
  exports: [VerificationQueueService],
})
export class VerificationModule {}
