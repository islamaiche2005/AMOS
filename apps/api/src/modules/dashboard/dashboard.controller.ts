import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard)
@Controller({ version: '1', path: 'dashboard' })
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  @RequirePermissions(Permissions.ANALYTICS_READ)
  async getOverview(@CurrentUser('tenantId') tenantId: string) {
    return this.dashboardService.getOverview(tenantId);
  }

  @Get('stores/:storeId/overview')
  @RequirePermissions(Permissions.ANALYTICS_READ)
  async getStoreOperationalOverview(
    @CurrentUser('tenantId') tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
  ) {
    return this.dashboardService.getStoreOperationalOverview(tenantId, storeId);
  }
}
