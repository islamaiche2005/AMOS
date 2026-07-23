import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { WorkflowGraphValidator } from '../utils/dag-validator.util';
import { WorkflowSchedulerService } from './workflow-scheduler.service';
import { WorkflowDAG } from '../interfaces/workflow.interface';
import { WorkflowStatus } from '@prisma/client';

@Injectable()
export class WorkflowEngineService {
  private readonly logger = new Logger(WorkflowEngineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: WorkflowSchedulerService,
  ) {}

  /**
   * Publishes a specific version of a workflow.
   * Performs validation on the graph before publishing.
   */
  async publishWorkflow(tenantId: string, workflowId: string, versionId: string): Promise<any> {
    const version = await this.prisma.workflowVersion.findFirst({
      where: { id: versionId, workflowId, workflow: { tenantId } },
      include: {
        triggers: true,
        conditions: true,
        actions: true,
      }
    });

    if (!version) {
      throw new NotFoundException(`Workflow version not found`);
    }

    // Build graph for validation
    const graph: WorkflowDAG = { nodes: {}, startNodeIds: [] };
    
    for (const t of version.triggers) {
      graph.nodes[t.id] = { id: t.id, type: 'TRIGGER', entityId: t.id, nextNodes: (t.nextNodes as string[]) || [], errorNodes: [] };
      graph.startNodeIds.push(t.id);
    }
    for (const c of version.conditions) {
      // Collect true/false paths if nested mapping is used
      let nextNodes: string[] = [];
      const configNext = c.nextNodes as any;
      if (configNext) {
        if (Array.isArray(configNext)) nextNodes = configNext;
        else {
          if (configNext.true) nextNodes.push(...configNext.true);
          if (configNext.false) nextNodes.push(...configNext.false);
        }
      }
      graph.nodes[c.id] = { id: c.id, type: 'CONDITION', entityId: c.id, nextNodes, errorNodes: [] };
    }
    for (const a of version.actions) {
      let nextNodes: string[] = [];
      const configNext = a.nextNodes as any;
      if (Array.isArray(configNext)) nextNodes = configNext;

      graph.nodes[a.id] = { id: a.id, type: a.type, entityId: a.id, nextNodes, errorNodes: [] };
    }

    // Validate the DAG
    try {
      WorkflowGraphValidator.validate(graph);
    } catch (err: any) {
      throw new BadRequestException(`Workflow validation failed: ${err.message}`);
    }

    // Archive previously active versions
    await this.prisma.workflowVersion.updateMany({
      where: { workflowId, status: WorkflowStatus.PUBLISHED },
      data: { status: WorkflowStatus.ARCHIVED }
    });

    // Publish this version
    await this.prisma.workflowVersion.update({
      where: { id: versionId },
      data: { status: WorkflowStatus.PUBLISHED }
    });

    // Update active version on workflow
    await this.prisma.workflow.update({
      where: { id: workflowId },
      data: { activeVersionId: versionId, status: WorkflowStatus.PUBLISHED }
    });

    // Trigger sync for schedules
    await this.scheduler.triggerSync();

    this.logger.log(`Workflow ${workflowId} version ${versionId} published successfully`);
    return { success: true };
  }

  async getMetrics(tenantId: string) {
    const [queued, running, completed, failed, cancelled] = await Promise.all([
      this.prisma.workflowExecution.count({ where: { tenantId, status: 'PENDING' } }),
      this.prisma.workflowExecution.count({ where: { tenantId, status: 'RUNNING' } }),
      this.prisma.workflowExecution.count({ where: { tenantId, status: 'COMPLETED' } }),
      this.prisma.workflowExecution.count({ where: { tenantId, status: 'FAILED' } }),
      this.prisma.workflowExecution.count({ where: { tenantId, status: 'CANCELLED' } }),
    ]);

    // Average duration for completed
    const completedExecutions = await this.prisma.workflowExecution.findMany({
      where: { tenantId, status: 'COMPLETED', startedAt: { not: null }, completedAt: { not: null } },
      select: { startedAt: true, completedAt: true }
    });

    let avgDuration = 0;
    if (completedExecutions.length > 0) {
      const totalDurations = completedExecutions.reduce((acc, curr) => {
        return acc + (curr.completedAt!.getTime() - curr.startedAt!.getTime());
      }, 0);
      avgDuration = totalDurations / completedExecutions.length;
    }

    return {
      queued, running, completed, failed, cancelled, avgDurationMs: avgDuration
    };
  }

  async exportWorkflow(tenantId: string, workflowId: string, versionId?: string) {
    const workflow = await this.prisma.workflow.findFirst({
      where: { id: workflowId, tenantId },
      include: {
        versions: {
          where: versionId ? { id: versionId } : undefined,
          orderBy: { version: 'desc' },
          take: 1,
          include: {
            triggers: true,
            conditions: true,
            actions: true,
            variables: true,
            schedules: true,
          }
        }
      }
    });

    if (!workflow || workflow.versions.length === 0) {
      throw new NotFoundException(`Workflow or version not found for export`);
    }

    // Strip IDs for portable export
    const versionData = workflow.versions[0];
    
    return {
      version: 1.0, // Export format version
      metadata: {
        name: workflow.name,
        description: workflow.description,
      },
      workflow: {
        triggers: versionData.triggers.map(t => ({ type: t.type, config: t.config, nextNodes: t.nextNodes })),
        conditions: versionData.conditions.map(c => ({ type: c.type, field: c.field, operator: c.operator, value: c.value, nextNodes: c.nextNodes })),
        actions: versionData.actions.map(a => ({ type: a.type, config: a.config, nextNodes: a.nextNodes, continueOnError: a.continueOnError, stopWorkflow: a.stopWorkflow, retryCount: a.retryCount, timeoutMs: a.timeoutMs })),
        variables: versionData.variables.map(v => ({ name: v.name, type: v.type, defaultValue: v.defaultValue })),
        schedules: versionData.schedules.map(s => ({ cronExpression: s.cronExpression, timezone: s.timezone, startDate: s.startDate, endDate: s.endDate, maxExecutions: s.maxExecutions })),
      }
    };
  }
}
