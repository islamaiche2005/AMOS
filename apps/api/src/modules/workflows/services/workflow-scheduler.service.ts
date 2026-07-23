import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class WorkflowSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(WorkflowSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('workflows') private readonly workflowsQueue: Queue,
  ) {}

  onModuleInit() {
    this.logger.log('WorkflowSchedulerService initialized');
    // In a distributed setup, scheduling might be pushed to BullMQ repeatable jobs instead of local Cron.
    // However, to satisfy "Support scheduled workflows" we can load active schedules and add them as repeatable jobs.
    this.syncSchedules();
  }

  /**
   * Syncs all active WorkflowSchedules into BullMQ repeatable jobs.
   */
  async syncSchedules() {
    // 1. Clear existing repeatable jobs to avoid duplicates
    const repeatableJobs = await this.workflowsQueue.getRepeatableJobs();
    for (const job of repeatableJobs) {
      if (job.name === 'execute-workflow') {
        await this.workflowsQueue.removeRepeatableByKey(job.key);
      }
    }

    // 2. Load active workflows that have schedules
    const schedules = await this.prisma.workflowSchedule.findMany({
      where: {
        version: {
          status: 'PUBLISHED',
          workflow: { deletedAt: null }
        }
      },
      include: {
        version: {
          include: { workflow: true }
        }
      }
    });

    for (const schedule of schedules) {
      if (!schedule.version.workflow) continue;

      const jobId = `schedule-${schedule.id}`;
      const options: any = {
        repeat: {
          pattern: schedule.cronExpression,
          tz: schedule.timezone,
        },
        jobId,
      };

      if (schedule.startDate) options.repeat.startDate = schedule.startDate;
      if (schedule.endDate) options.repeat.endDate = schedule.endDate;
      if (schedule.maxExecutions) options.repeat.limit = schedule.maxExecutions;

      await this.workflowsQueue.add('execute-workflow', {
        tenantId: schedule.version.workflow.tenantId,
        workflowId: schedule.version.workflowId,
        versionId: schedule.versionId,
        triggerType: 'schedule',
        payload: { scheduleId: schedule.id },
      }, options);

      this.logger.debug(`Synced schedule ${schedule.id} for workflow ${schedule.version.workflowId}`);
    }
  }

  // Also expose an endpoint to trigger sync when a workflow is published/unpublished
  async triggerSync() {
    await this.syncSchedules();
  }
}
