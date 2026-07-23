import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { WebhookEndpointsService } from '../services/webhook-endpoints.service';
import { CreateWebhookDto, UpdateWebhookDto } from '../dto/webhook.dto';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { RoleGuard } from '../../../common/guards/role.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { User } from '@prisma/client';

@UseGuards(AuthGuard, TenantGuard, RoleGuard)
@Controller('api/v1/notifications/webhooks')
export class WebhookEndpointsController {
  constructor(private readonly webhookService: WebhookEndpointsService) {}

  @Post()
  @RequirePermissions('manage_notifications')
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Body() dto: CreateWebhookDto,
  ) {
    return this.webhookService.create(tenantId, dto, user);
  }

  @Get()
  @RequirePermissions('view_notifications')
  findAll(@CurrentTenant() tenantId: string) {
    return this.webhookService.findAll(tenantId);
  }

  @Get(':id')
  @RequirePermissions('view_notifications')
  findOne(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.webhookService.findOne(tenantId, id);
  }

  @Get(':id/deliveries')
  @RequirePermissions('view_notifications')
  getDeliveries(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.webhookService.getDeliveryHistory(tenantId, id);
  }

  @Patch(':id')
  @RequirePermissions('manage_notifications')
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdateWebhookDto,
  ) {
    return this.webhookService.update(tenantId, id, dto, user);
  }

  @Delete(':id')
  @RequirePermissions('manage_notifications')
  remove(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    return this.webhookService.remove(tenantId, id, user);
  }
}
