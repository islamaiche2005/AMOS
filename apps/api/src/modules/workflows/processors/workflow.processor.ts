import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../../prisma/prisma.service';
import { WorkflowExecutionStatus } from '@prisma/client';
import { ConditionEngineService } from '../services/condition-engine.service';
import { ActionEngineService } from '../services/action-engine.service';
import { WorkflowExecutionContext, WorkflowDAG } from '../interfaces/workflow.interface';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { sanitizeSensitiveData } from '../../../common/security/sensitive-data-sanitizer';
import { safePersistedErrorMessage } from '../../../common/security/safe-persisted-error';

@Processor('workflows')
export class WorkflowProcessor extends WorkerHost {
  private readonly logger = new Logger(WorkflowProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly conditionEngine: ConditionEngineService,
    private readonly actionEngine: ActionEngineService,
    @InjectQueue('workflows') private readonly workflowsQueue: Queue,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    const { tenantId, workflowId, versionId, triggerNodeId, payload, executionId: existingExecutionId, currentNodeId, state: incomingState } = job.data;

    let executionId = existingExecutionId;
    let state = incomingState || {};
    
    // 1. Create or load execution
    if (!executionId) {
      const execution = await this.prisma.workflowExecution.create({
        data: {
          tenantId,
          workflowId,
          versionId,
          status: WorkflowExecutionStatus.RUNNING,
          context: sanitizeSensitiveData(payload),
          state: sanitizeSensitiveData(state),
          startedAt: new Date(),
        }
      });
      executionId = execution.id;
    }

    const version = await this.prisma.workflowVersion.findUnique({
      where: { id: versionId },
    });

    if (!version) {
      throw new Error(`WorkflowVersion ${versionId} not found`);
    }

    const workflow = await this.prisma.workflow.findUnique({
      where: { id: workflowId },
    });

    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found`);
    }

    const execution = await this.prisma.workflowExecution.findUnique({
      where: { id: executionId },
      include: { tenant: true },
    });

    if (!execution) {
      throw new Error(`Execution ${executionId} not found`);
    }

    // Prepare graph from version.definition
    // We assume the DAG is stored in version.definition as WorkflowDAG
    // But wait, the schema doesn't have version.definition. The templates have definition.
    // Versions have separate models: triggers, conditions, actions!
    // So we must fetch them all and build the graph.
    const [triggers, conditions, actions] = await Promise.all([
      this.prisma.workflowTrigger.findMany({ where: { versionId } }),
      this.prisma.workflowCondition.findMany({ where: { versionId } }),
      this.prisma.workflowAction.findMany({ where: { versionId } }),
    ]);

    const graph: WorkflowDAG = { nodes: {}, startNodeIds: [] };
    
    for (const t of triggers) {
      graph.nodes[t.id] = { id: t.id, type: 'TRIGGER', entityId: t.id, nextNodes: (t.nextNodes as string[]) || [], errorNodes: [] };
      graph.startNodeIds.push(t.id);
    }
    for (const c of conditions) {
      // Conditions might branch, so nextNodes might be an object { true: [], false: [] }
      // For simplicity in a flat array, we assume nextNodes is string[] for standard nodes.
      // But we will pass the full entity config to the engine.
      graph.nodes[c.id] = { id: c.id, type: 'CONDITION', entityId: c.id, nextNodes: (c.nextNodes as string[]) || [], errorNodes: [] };
    }
    for (const a of actions) {
      graph.nodes[a.id] = { id: a.id, type: a.type, entityId: a.id, nextNodes: (a.nextNodes as string[]) || [], errorNodes: [] };
    }

    const context: WorkflowExecutionContext = {
      tenantId,
      tenant: execution.tenant,
      workflow,
      version,
      execution,
      triggerType: 'event', // TODO: pass actual trigger
      payload: execution.context as Record<string, any>,
      variables: {}, // TODO: evaluate WorkflowVariables
      state: state,
    };

    // If starting fresh, start from trigger's next nodes
    let nodesToProcess: string[] = [];
    if (!currentNodeId) {
       const triggerNode = graph.nodes[triggerNodeId];
       if (triggerNode) nodesToProcess = [...triggerNode.nextNodes];
    } else {
       nodesToProcess = [currentNodeId];
    }

    // Simple BFS runner (assumes fast synchronous execution for now)
    // In a real distributed engine, we would enqueue a new job for EACH step or async step.
    // For MVP of Phase 17, we execute in a while loop until the queue is empty or we hit an async boundary (like Delay).
    
    while (nodesToProcess.length > 0) {
      const currentId = nodesToProcess.shift()!;
      const node = graph.nodes[currentId];
      if (!node) continue;

      const stepStart = new Date();
      let stepStatus: WorkflowExecutionStatus = WorkflowExecutionStatus.COMPLETED;
      let stepOutput: any = null;
      let stepError: string | null = null;
      let nextNodesToQueue: string[] = [];

      try {
        if (node.type === 'CONDITION') {
          const conditionEntity = conditions.find(c => c.id === node.entityId);
          const result = await this.conditionEngine.evaluateNode(conditionEntity, context);
          stepOutput = { result };
          // Assume nextNodes is an object { true: [id], false: [id] } for conditions
          const routes: any = conditionEntity?.nextNodes || {};
          if (result && Array.isArray(routes.true)) nextNodesToQueue = routes.true;
          else if (!result && Array.isArray(routes.false)) nextNodesToQueue = routes.false;
        } else if (node.type === 'DELAY') {
          const actionEntity = actions.find(a => a.id === node.entityId);
          const delayMs = (actionEntity?.config as any)?.delayMs || 1000;
          
          // Log step and enqueue the NEXT nodes after delay
          await this.prisma.workflowExecutionStep.create({
            data: {
              executionId,
              nodeId: node.id,
              type: node.type,
              status: WorkflowExecutionStatus.PAUSED,
              startedAt: stepStart,
              completedAt: new Date(),
              durationMs: new Date().getTime() - stepStart.getTime(),
            }
          });

          // Enqueue next nodes
          for (const nextId of node.nextNodes) {
            await this.workflowsQueue.add('execute-workflow', {
              ...job.data,
              executionId,
              currentNodeId: nextId,
              state: sanitizeSensitiveData(context.state),
            }, { delay: delayMs });
          }
          
          // Update execution to PAUSED
          await this.prisma.workflowExecution.update({
            where: { id: executionId },
            data: { status: WorkflowExecutionStatus.PAUSED, state: sanitizeSensitiveData(context.state) }
          });
          
          return; // Exit current job!
        } else {
          // General Action
          const actionEntity = actions.find(a => a.id === node.entityId);
          stepOutput = await this.actionEngine.executeNode(actionEntity, context);
          
          // Save output to state
          context.state[node.id] = stepOutput;
          
          nextNodesToQueue = node.nextNodes;
        }
      } catch (err: any) {
        stepStatus = WorkflowExecutionStatus.FAILED;
        stepError = safePersistedErrorMessage(err, 'Unknown error');
        
        const actionEntity = actions.find(a => a.id === node.entityId);
        if (actionEntity && !actionEntity.continueOnError) {
          // Stop workflow
          await this.prisma.workflowExecutionStep.create({
            data: {
              executionId,
              nodeId: node.id,
              type: node.type,
              status: stepStatus,
              error: stepError,
              startedAt: stepStart,
              completedAt: new Date(),
              durationMs: new Date().getTime() - stepStart.getTime(),
            }
          });
          
          await this.prisma.workflowExecution.update({
             where: { id: executionId },
             data: { status: WorkflowExecutionStatus.FAILED, error: stepError, completedAt: new Date() }
          });
          throw err; // Fail job
        }
        
        // If continueOnError, we might go to errorNodes
        if (node.errorNodes && node.errorNodes.length > 0) {
          nextNodesToQueue = node.errorNodes;
        }
      }

      await this.prisma.workflowExecutionStep.create({
        data: {
          executionId,
          nodeId: node.id,
          type: node.type,
          status: stepStatus,
          output: sanitizeSensitiveData(stepOutput),
          error: stepError,
          startedAt: stepStart,
          completedAt: new Date(),
          durationMs: new Date().getTime() - stepStart.getTime(),
        }
      });

      // Push next nodes to process
      // If PARALLEL or BRANCH, we might push multiple.
      nodesToProcess.push(...nextNodesToQueue);
    }

    // If we finished processing all nodes and didn't PAUSE
    await this.prisma.workflowExecution.update({
      where: { id: executionId },
      data: { status: WorkflowExecutionStatus.COMPLETED, state: sanitizeSensitiveData(context.state), completedAt: new Date() }
    });

    return { status: 'COMPLETED', executionId };
  }
}
