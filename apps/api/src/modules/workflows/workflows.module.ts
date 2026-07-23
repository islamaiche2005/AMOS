import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from '../../prisma/prisma.module';
import { TriggerRegistry } from './registries/trigger.registry';
import { ConditionRegistry } from './registries/condition.registry';
import { ActionRegistry } from './registries/action.registry';
import { TriggerEngineService } from './services/trigger-engine.service';
import { ConditionEngineService } from './services/condition-engine.service';
import { ActionEngineService } from './services/action-engine.service';
import { WorkflowSchedulerService } from './services/workflow-scheduler.service';
import { WorkflowEngineService } from './services/workflow-engine.service';
import { WorkflowProcessor } from './processors/workflow.processor';
import { WorkflowsController } from './controllers/workflows.controller';
import { WorkflowExecutionsController } from './controllers/workflow-executions.controller';
import { WorkflowTemplatesController } from './controllers/workflow-templates.controller';

@Module({
  imports: [
    PrismaModule,
    BullModule.registerQueue({
      name: 'workflows',
    }),
  ],
  controllers: [
    WorkflowsController,
    WorkflowExecutionsController,
    WorkflowTemplatesController,
  ],
  providers: [
    TriggerRegistry,
    ConditionRegistry,
    ActionRegistry,
    TriggerEngineService,
    ConditionEngineService,
    ActionEngineService,
    WorkflowSchedulerService,
    WorkflowEngineService,
    WorkflowProcessor,
  ],
  exports: [
    TriggerRegistry,
    ConditionRegistry,
    ActionRegistry,
    TriggerEngineService, // Exported so EventBus can call it
  ],
})
export class WorkflowsModule {}
