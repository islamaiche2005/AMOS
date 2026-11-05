import { Controller, Get, Query, Param, UseGuards, Version } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { GetAnalyticsDto } from './dto/get-analytics.dto';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';

@Controller('stores/:storeId/analytics')
@UseGuards(TenantGuard, StoreAccessGuard, PermissionGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Version('1')
  @Get('overview')
  @RequirePermissions(Permissions.ANALYTICS_READ)
  getOverview(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Query() dto: GetAnalyticsDto,
  ) {
    return this.analyticsService.getOverview(user.tenantId as string, storeId as string, dto);
  }

  @Version('1')
  @Get('trends')
  @RequirePermissions(Permissions.ANALYTICS_READ)
  getTrends(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Query() dto: GetAnalyticsDto,
  ) {
    return this.analyticsService.getTrends(user.tenantId as string, storeId as string, dto);
  }

  @Version('1')
  @Get('order-status-distribution')
  @RequirePermissions(Permissions.ANALYTICS_READ)
  getStatusDistribution(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Query() dto: GetAnalyticsDto,
  ) {
    return this.analyticsService.getStatusDistribution(user.tenantId as string, storeId as string, dto);
  }
}
