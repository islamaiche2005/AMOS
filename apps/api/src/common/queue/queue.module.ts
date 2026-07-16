import { Module, Global } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueMetricsService } from './services/queue-metrics.service';
import { VerificationModule } from './test/verification.module';
import { REDIS_CLIENT } from '../redis/redis.module';
import Redis from 'ioredis';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis) => ({
        connection: redis,
      }),
    }),
    VerificationModule,
  ],
  providers: [QueueMetricsService],
  exports: [BullModule, QueueMetricsService],
})
export class QueueModule {}
