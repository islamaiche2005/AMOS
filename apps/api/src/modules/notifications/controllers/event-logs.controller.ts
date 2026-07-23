import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { EventLogsService } from '../services/event-logs.service';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { RoleGuard } from '../../../common/guards/role.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';

@UseGuards(AuthGuard, TenantGuard, RoleGuard)
@Controller('api/v1/notifications/events')
export class EventLogsController {
  constructor(private readonly eventLogsService: EventLogsService) {}

  @Get()
  @RequirePermissions('manage_notifications') 
  findAll(
    @CurrentTenant() tenantId: string,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    return this.eventLogsService.findAll(tenantId, take ? parseInt(take) : 50, skip ? parseInt(skip) : 0);
  }

  @Get(':id')
  @RequirePermissions('manage_notifications')
  findOne(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.eventLogsService.findOne(tenantId, id);
  }
}
