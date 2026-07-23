import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';

@Controller('workflow-templates')
@UseGuards(AuthGuard, TenantGuard)
export class WorkflowTemplatesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('WORKFLOW_TEMPLATE')
  async list(@Req() req: any) {
    // Engine must first load tenant templates, then global templates.
    const templates = await this.prisma.workflowTemplate.findMany({
      where: {
        OR: [
          { tenantId: req.tenantId },
          { isGlobal: true }
        ]
      },
      orderBy: [
        { isGlobal: 'asc' }, // Tenant templates first (isGlobal = false)
        { createdAt: 'desc' }
      ]
    });

    return templates;
  }
}
