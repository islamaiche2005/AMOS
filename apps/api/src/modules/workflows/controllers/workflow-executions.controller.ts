import { Controller, Get, Post, Param, UseGuards, Req } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Controller('workflow-executions')
@UseGuards(AuthGuard, TenantGuard)
export class WorkflowExecutionsController {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('workflows') private readonly workflowsQueue: Queue,
  ) {}

  @Get()
  @RequirePermissions('WORKFLOW_HISTORY')
  async list(@Req() req: any) {
    return this.prisma.workflowExecution.findMany({
      where: { tenantId: req.tenantId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  @Get(':id')
  @RequirePermissions('WORKFLOW_HISTORY')
  async get(@Req() req: any, @Param('id') id: string) {
    return this.prisma.workflowExecution.findFirst({
      where: { id, tenantId: req.tenantId },
      include: {
        steps: {
          orderBy: { createdAt: 'asc' }
        }
      }
    });
  }

  @Post(':id/retry')
  @RequirePermissions('WORKFLOW_EXECUTE')
  async retry(@Req() req: any, @Param('id') id: string) {
    const execution = await this.prisma.workflowExecution.findFirst({
      where: { id, tenantId: req.tenantId, status: 'FAILED' }
    });

    if (!execution) throw new Error('Execution not found or not failed');

    await this.prisma.workflowExecution.update({
      where: { id },
      data: { status: 'PENDING', retryCount: { increment: 1 } }
    });

    await this.workflowsQueue.add('execute-workflow', {
      tenantId: req.tenantId,
      workflowId: execution.workflowId,
      versionId: execution.versionId,
      executionId: execution.id,
      state: execution.state, // Resumes with last known state
    });

    return { success: true };
  }
}
