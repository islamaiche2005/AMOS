import { Injectable, Logger } from '@nestjs/common';
import { WorkflowActionContract } from '../interfaces/workflow.interface';

@Injectable()
export class ActionRegistry {
  private readonly logger = new Logger(ActionRegistry.name);
  private readonly actions = new Map<string, WorkflowActionContract>();

  register(action: WorkflowActionContract) {
    if (this.actions.has(action.getType())) {
      this.logger.warn(`Action ${action.getType()} is being overwritten.`);
    }
    this.actions.set(action.getType(), action);
    this.logger.debug(`Registered Action: ${action.getType()}`);
  }

  get(type: string): WorkflowActionContract {
    const action = this.actions.get(type);
    if (!action) {
      throw new Error(`Action type '${type}' not found in registry.`);
    }
    return action;
  }

  getAll(): WorkflowActionContract[] {
    return Array.from(this.actions.values());
  }
}
