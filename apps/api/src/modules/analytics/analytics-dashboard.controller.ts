import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AnalyticsDashboardService } from './analytics-dashboard.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { AuthGuard } from '../../common/guards/auth.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';

@Controller({ version: '1', path: 'analytics/dashboard' })
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class AnalyticsDashboardController {
  constructor(private readonly analyticsDashboardService: AnalyticsDashboardService) {}

  @Get()
  @RequirePermissions(Permissions.ANALYTICS_READ)
  async getDashboardAnalytics(
    @CurrentTenant() tenantId: string,
    @Query('range') range: string,
    @Query('startDate') customStart?: string,
    @Query('endDate') customEnd?: string,
  ) {
    return this.analyticsDashboardService.getDashboardAnalytics(
      tenantId,
      range || '30d',
      customStart,
      customEnd,
    );
  }
}
