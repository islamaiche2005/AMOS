import { Injectable, Logger } from '@nestjs/common';
import { WorkflowConditionContract } from '../interfaces/workflow.interface';

@Injectable()
export class ConditionRegistry {
  private readonly logger = new Logger(ConditionRegistry.name);
  private readonly conditions = new Map<string, WorkflowConditionContract>();

  register(condition: WorkflowConditionContract) {
    if (this.conditions.has(condition.getType())) {
      this.logger.warn(`Condition ${condition.getType()} is being overwritten.`);
    }
    this.conditions.set(condition.getType(), condition);
    this.logger.debug(`Registered Condition: ${condition.getType()}`);
  }

  get(type: string): WorkflowConditionContract {
    const condition = this.conditions.get(type);
    if (!condition) {
      throw new Error(`Condition type '${type}' not found in registry.`);
    }
    return condition;
  }

  getAll(): WorkflowConditionContract[] {
    return Array.from(this.conditions.values());
  }
}
