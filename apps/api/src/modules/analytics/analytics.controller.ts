import { Controller, Get, Query, Param, UseGuards, Version } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { GetAnalyticsDto } from './dto/get-analytics.dto';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permission } from '@amos/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('stores/:storeId/analytics')
@UseGuards(TenantGuard, StoreAccessGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Version('1')
  @Get('overview')
  @RequirePermissions(Permission.ANALYTICS_VIEW)
  getOverview(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Query() dto: GetAnalyticsDto,
  ) {
    return this.analyticsService.getOverview(user.tenantId as string, storeId as string, dto);
  }

  @Version('1')
  @Get('trends')
  @RequirePermissions(Permission.ANALYTICS_VIEW)
  getTrends(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Query() dto: GetAnalyticsDto,
  ) {
    return this.analyticsService.getTrends(user.tenantId as string, storeId as string, dto);
  }

  @Version('1')
  @Get('order-status-distribution')
  @RequirePermissions(Permission.ANALYTICS_VIEW)
  getStatusDistribution(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Query() dto: GetAnalyticsDto,
  ) {
    return this.analyticsService.getStatusDistribution(user.tenantId as string, storeId as string, dto);
  }
}
