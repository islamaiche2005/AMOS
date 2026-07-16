import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

export interface QueueMetrics {
  completed: number;
  failed: number;
  active: number;
  waiting: number;
  delayed: number;
}

@Injectable()
export class QueueMetricsService {
  async getMetrics(queue: Queue): Promise<QueueMetrics> {
    const [completed, failed, active, waiting, delayed] = await Promise.all([
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getActiveCount(),
      queue.getWaitingCount(),
      queue.getDelayedCount(),
    ]);

    return {
      completed,
      failed,
      active,
      waiting,
      delayed,
    };
  }
}
