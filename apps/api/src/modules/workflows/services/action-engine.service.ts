import { Injectable, Logger } from '@nestjs/common';
import { ActionRegistry } from '../registries/action.registry';
import { WorkflowExecutionContext } from '../interfaces/workflow.interface';

@Injectable()
export class ActionEngineService {
  private readonly logger = new Logger(ActionEngineService.name);

  constructor(private readonly registry: ActionRegistry) {}

  async executeNode(nodeConfig: any, context: WorkflowExecutionContext): Promise<any> {
    const type = nodeConfig.type;
    if (!type) {
      throw new Error('Action node missing type');
    }

    const action = this.registry.get(type);
    return action.execute(context, nodeConfig);
  }
}
