import { Controller, Get, Post, Body, Param, Put, Delete, UseGuards, Req } from '@nestjs/common';
import { WorkflowEngineService } from '../services/workflow-engine.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { WorkflowStatus } from '@prisma/client';

@Controller('workflows')
@UseGuards(AuthGuard, TenantGuard)
export class WorkflowsController {
  constructor(
    private readonly workflowEngine: WorkflowEngineService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @RequirePermissions('WORKFLOW_READ')
  async list(@Req() req: any) {
    return this.prisma.workflow.findMany({
      where: { tenantId: req.tenantId, deletedAt: null },
      include: {
        activeVersion: true,
      }
    });
  }

  @Post()
  @RequirePermissions('WORKFLOW_CREATE')
  async create(@Req() req: any, @Body() dto: any) {
    const workflow = await this.prisma.workflow.create({
      data: {
        tenantId: req.tenantId,
        name: dto.name,
        description: dto.description,
        status: WorkflowStatus.DRAFT,
      }
    });

    const version = await this.prisma.workflowVersion.create({
      data: {
        workflowId: workflow.id,
        version: 1,
        status: WorkflowStatus.DRAFT,
      }
    });

    return { workflow, version };
  }

  @Post(':id/versions/:versionId/publish')
  @RequirePermissions('WORKFLOW_UPDATE')
  async publish(@Req() req: any, @Param('id') id: string, @Param('versionId') versionId: string) {
    return this.workflowEngine.publishWorkflow(req.tenantId, id, versionId);
  }

  @Get('metrics')
  @RequirePermissions('WORKFLOW_READ')
  async getMetrics(@Req() req: any) {
    return this.workflowEngine.getMetrics(req.tenantId);
  }

  @Get(':id/export')
  @RequirePermissions('WORKFLOW_READ')
  async export(@Req() req: any, @Param('id') id: string) {
    return this.workflowEngine.exportWorkflow(req.tenantId, id);
  }

  // Simplified REST for nodes. Real app would have dedicated endpoints for triggers/conditions/actions
}
