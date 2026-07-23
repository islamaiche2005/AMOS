import { User, Tenant, Workflow, WorkflowVersion, WorkflowExecution, WorkflowStatus, WorkflowExecutionStatus } from '@prisma/client';

export interface WorkflowExecutionContext {
  tenantId: string;
  tenant: Tenant;
  user?: User; // Optional, only if triggered by user action
  workflow: Workflow;
  version: WorkflowVersion;
  execution: WorkflowExecution;
  triggerType: string;
  payload: Record<string, any>;
  variables: Record<string, any>; // Resolved workflow variables
  state: Record<string, any>; // Current execution state (step outputs, etc.)
  services?: any; // To be injected dynamically (like PrismaService) for complex actions if needed, though better passed by the engine
}

export interface WorkflowTriggerContract {
  getType(): string;
  evaluate(payload: any, config: any): boolean | Promise<boolean>;
}

export interface WorkflowConditionContract {
  getType(): string;
  evaluate(context: WorkflowExecutionContext, config: any): boolean | Promise<boolean>;
}

export interface WorkflowActionContract {
  getType(): string;
  execute(context: WorkflowExecutionContext, config: any): Promise<any>;
}

export interface DAGNode {
  id: string;
  type: string; // 'TRIGGER', 'CONDITION', 'ACTION', 'DELAY', 'BRANCH', 'MERGE', 'PARALLEL', 'SUB_WORKFLOW'
  entityId: string; // Reference to WorkflowAction.id, WorkflowCondition.id, WorkflowTrigger.id
  nextNodes: string[]; // List of next node IDs
  errorNodes?: string[]; // Nodes to execute on error (compensation/catch)
}

export interface WorkflowDAG {
  nodes: Record<string, DAGNode>;
  startNodeIds: string[];
}
