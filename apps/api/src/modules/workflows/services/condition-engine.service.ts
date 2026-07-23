import { Injectable, Logger } from '@nestjs/common';
import { ConditionRegistry } from '../registries/condition.registry';
import { WorkflowExecutionContext } from '../interfaces/workflow.interface';

@Injectable()
export class ConditionEngineService {
  private readonly logger = new Logger(ConditionEngineService.name);

  constructor(private readonly registry: ConditionRegistry) {}

  async evaluateNode(nodeConfig: any, context: WorkflowExecutionContext): Promise<boolean> {
    const type = nodeConfig.type;
    if (!type) {
      throw new Error('Condition node missing type');
    }

    // Handle nested logical operators implicitly built-in if needed, 
    // or assume they are registered in the registry like any other condition.
    if (type === 'AND') {
      const conditions = nodeConfig.conditions || [];
      for (const cond of conditions) {
        const result = await this.evaluateNode(cond, context);
        if (!result) return false;
      }
      return true;
    }

    if (type === 'OR') {
      const conditions = nodeConfig.conditions || [];
      for (const cond of conditions) {
        const result = await this.evaluateNode(cond, context);
        if (result) return true;
      }
      return false;
    }

    const condition = this.registry.get(type);
    return condition.evaluate(context, nodeConfig);
  }
}
