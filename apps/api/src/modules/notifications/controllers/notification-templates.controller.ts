import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { NotificationTemplatesService } from '../services/notification-templates.service';
import { CreateTemplateDto, UpdateTemplateDto } from '../dto/template.dto';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { RoleGuard } from '../../../common/guards/role.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { User } from '@prisma/client';

@UseGuards(AuthGuard, TenantGuard, RoleGuard)
@Controller('api/v1/notifications/templates')
export class NotificationTemplatesController {
  constructor(private readonly templatesService: NotificationTemplatesService) {}

  @Post()
  @RequirePermissions('manage_notifications')
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Body() dto: CreateTemplateDto,
  ) {
    return this.templatesService.create(tenantId, dto, user);
  }

  @Get()
  @RequirePermissions('view_notifications')
  findAll(@CurrentTenant() tenantId: string) {
    return this.templatesService.findAll(tenantId);
  }

  @Get(':id')
  @RequirePermissions('view_notifications')
  findOne(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.templatesService.findOne(tenantId, id);
  }

  @Patch(':id')
  @RequirePermissions('manage_notifications')
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.templatesService.update(tenantId, id, dto, user);
  }

  @Delete(':id')
  @RequirePermissions('manage_notifications')
  remove(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    return this.templatesService.remove(tenantId, id, user);
  }
}
