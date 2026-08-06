import { Controller, Get, Patch, Body, Headers, Query, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { FinanceMvpService } from '../services/finance-mvp.service';

@ApiTags('Finance')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard)
@Controller({ version: '1', path: 'finance' })
export class FinanceMvpController {
  constructor(private readonly financeService: FinanceMvpService) {}

  @Get('summary')
  @RequirePermissions(Permissions.ANALYTICS_READ) // Reuse permission for now, or use a specific finance one
  async getSummary(@CurrentUser('tenantId') tenantId: string) {
    return this.financeService.getSummary(tenantId);
  }

  @Get('transactions')
  @RequirePermissions(Permissions.ANALYTICS_READ)
  async getTransactions(
    @CurrentUser('tenantId') tenantId: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.financeService.getTransactions(tenantId, skip ? Number(skip) : 0, take ? Number(take) : 50);
  }

  @Patch('settings')
  @RequirePermissions(Permissions.SETTINGS_MANAGE) // Adjust per actual permissions
  async updateSettings(
    @CurrentUser('tenantId') tenantId: string,
    @Body() payload: { packagingCost: number; confirmationCost: number }
  ) {
    return this.financeService.updateStoreSettings(tenantId, payload);
  }

  @Patch('orders/:orderId/advertising')
  @RequirePermissions(Permissions.ANALYTICS_READ) // Adjust per actual permissions
  async updateAdvertisingCost(
    @CurrentUser('tenantId') tenantId: string,
    @Param('orderId') orderId: string,
    @Body('amount') amount: number
  ) {
    return this.financeService.updateAdvertisingCost(tenantId, orderId, amount);
  }
}
