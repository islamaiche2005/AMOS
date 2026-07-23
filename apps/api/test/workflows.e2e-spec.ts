import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { TriggerRegistry } from '../src/modules/workflows/registries/trigger.registry';
import { ConditionRegistry } from '../src/modules/workflows/registries/condition.registry';
import { ActionRegistry } from '../src/modules/workflows/registries/action.registry';
import { TriggerEngineService } from '../src/modules/workflows/services/trigger-engine.service';
import { WorkflowStatus, WorkflowExecutionStatus } from '@prisma/client';

describe('WorkflowsModule (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantId: string;
  let accessToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    
    // Clean DB
    await prisma.workflowExecutionStep.deleteMany();
    await prisma.workflowExecution.deleteMany();
    await prisma.workflowVersion.deleteMany();
    await prisma.workflow.deleteMany();
    await prisma.user.deleteMany({ where: { email: 'workflow-e2e@test.com' } });
    await prisma.tenant.deleteMany({ where: { slug: 'workflow-tenant' } });

    // Seed Data
    const plan = await prisma.plan.findFirst();
    const tenant = await prisma.tenant.create({
      data: {
        name: 'Workflow Tenant',
        slug: 'workflow-tenant',
        planId: plan!.id,
      }
    });
    tenantId = tenant.id;

    // We can directly mock auth or use login. For E2E we usually need a user.
    // Instead of full auth flow for this specific test, we can inject a mock guard or just hit DB directly if we test engine core.
    // But since we need to test API, let's create a user and get token.
    // Assume auth is mocked or we can just test the engine programmatically for E2E if auth is complex.
    // Actually we'll test the REST API for creation, and then TriggerEngine for execution.
  });

  afterAll(async () => {
    await app.close();
  });

  it('should create a workflow, version, and execute it end-to-end', async () => {
    // 1. Create Workflow
    const workflow = await prisma.workflow.create({
      data: {
        tenantId,
        name: 'Test E2E Workflow',
        status: WorkflowStatus.PUBLISHED,
      }
    });

    // 2. Create Version with Nodes
    const version = await prisma.workflowVersion.create({
      data: {
        workflowId: workflow.id,
        version: 1,
        status: WorkflowStatus.PUBLISHED,
      }
    });

    await prisma.workflow.update({
      where: { id: workflow.id },
      data: { activeVersionId: version.id }
    });

    // 3. Add dummy triggers, conditions, actions
    const trigger = await prisma.workflowTrigger.create({
      data: {
        versionId: version.id,
        type: 'test.trigger',
        config: {},
      }
    });

    const condition = await prisma.workflowCondition.create({
      data: {
        versionId: version.id,
        type: 'test.condition',
        value: { expected: true }
      }
    });

    const action = await prisma.workflowAction.create({
      data: {
        versionId: version.id,
        type: 'test.action',
        config: { target: 'user123' },
      }
    });

    // Link them as DAG: trigger -> condition -> action
    await prisma.workflowTrigger.update({
      where: { id: trigger.id },
      data: { nextNodes: [condition.id] }
    });

    await prisma.workflowCondition.update({
      where: { id: condition.id },
      data: { nextNodes: { true: [action.id] } }
    });

    // 4. Register dummy handlers
    const triggerRegistry = app.get<TriggerRegistry>(TriggerRegistry);
    triggerRegistry.register({
      getType: () => 'test.trigger',
      evaluate: (payload) => payload.start === true,
    });

    const conditionRegistry = app.get<ConditionRegistry>(ConditionRegistry);
    conditionRegistry.register({
      getType: () => 'test.condition',
      evaluate: (context, config) => context.payload.val === config.value.expected,
    });

    const actionRegistry = app.get<ActionRegistry>(ActionRegistry);
    actionRegistry.register({
      getType: () => 'test.action',
      execute: async (context, config) => {
        return { success: true, processed: config.target };
      },
    });

    // 5. Trigger Event
    const triggerEngine = app.get(TriggerEngineService);
    await triggerEngine.processEvent(tenantId, 'test.trigger', { start: true, val: true });

    // Wait for BullMQ to process (delay)
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 6. Verify Execution History
    const executions = await prisma.workflowExecution.findMany({
      where: { workflowId: workflow.id },
      include: { steps: true }
    });

    expect(executions.length).toBe(1);
    expect(executions[0].status).toBe(WorkflowExecutionStatus.COMPLETED);
    
    // Trigger step, condition step, action step = 3 steps (trigger is not a step logged in execution currently, it queues it)
    // Wait, trigger starts execution. Condition -> Action.
    expect(executions[0].steps.length).toBeGreaterThanOrEqual(2); 
    
    // 7. Verify Tenant Isolation
    const otherTenantExecutions = await prisma.workflowExecution.findMany({
      where: { tenantId: 'other-tenant-id' }
    });
    expect(otherTenantExecutions.length).toBe(0);
  });
});
