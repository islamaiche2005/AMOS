import { Injectable, Logger } from '@nestjs/common';
import { WorkflowTriggerContract } from '../interfaces/workflow.interface';

@Injectable()
export class TriggerRegistry {
  private readonly logger = new Logger(TriggerRegistry.name);
  private readonly triggers = new Map<string, WorkflowTriggerContract>();

  register(trigger: WorkflowTriggerContract) {
    if (this.triggers.has(trigger.getType())) {
      this.logger.warn(`Trigger ${trigger.getType()} is being overwritten.`);
    }
    this.triggers.set(trigger.getType(), trigger);
    this.logger.debug(`Registered Trigger: ${trigger.getType()}`);
  }

  get(type: string): WorkflowTriggerContract {
    const trigger = this.triggers.get(type);
    if (!trigger) {
      throw new Error(`Trigger type '${type}' not found in registry.`);
    }
    return trigger;
  }

  getAll(): WorkflowTriggerContract[] {
    return Array.from(this.triggers.values());
  }
}
