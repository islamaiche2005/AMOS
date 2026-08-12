import { Injectable, Logger } from '@nestjs/common';
import { TriggerRegistry } from '../registries/trigger.registry';
import { PrismaService } from '../../../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { WorkflowStatus } from '@prisma/client';
import { sanitizeSensitiveData } from '../../../common/security/sensitive-data-sanitizer';

@Injectable()
export class TriggerEngineService {
  private readonly logger = new Logger(TriggerEngineService.name);

  constructor(
    private readonly registry: TriggerRegistry,
    private readonly prisma: PrismaService,
    @InjectQueue('workflows') private readonly workflowsQueue: Queue,
  ) {}

  /**
   * Called when an event happens (e.g., from EventBus).
   * Finds matching workflows and queues them for execution.
   */
  async processEvent(tenantId: string, eventType: string, payload: any) {
    // 1. Find all published workflows for this tenant that have a trigger matching this eventType
    // Note: To make this scalable, we should query workflows where triggers match the eventType.
    // For now, we query all published workflows and filter in memory, or query via JSON.
    // In a real app, we might index trigger types.
    
    const workflows = await this.prisma.workflow.findMany({
      where: {
        tenantId,
        status: WorkflowStatus.PUBLISHED,
        deletedAt: null,
      },
      include: {
        activeVersion: {
          include: {
            triggers: true,
          }
        }
      }
    });

    for (const workflow of workflows) {
      if (!workflow.activeVersion) continue;

      const matchingTriggers = workflow.activeVersion.triggers.filter(t => t.type === eventType);
      
      for (const triggerNode of matchingTriggers) {
        const trigger = this.registry.get(triggerNode.type);
        const shouldRun = await trigger.evaluate(payload, triggerNode.config);
        
        if (shouldRun) {
          // Queue workflow execution
          await this.workflowsQueue.add('execute-workflow', {
            tenantId,
            workflowId: workflow.id,
            versionId: workflow.activeVersion.id,
            triggerNodeId: triggerNode.id,
            payload: sanitizeSensitiveData(payload),
          });
          this.logger.log(`Queued workflow ${workflow.id} for event ${eventType}`);
        }
      }
    }
  }
}
