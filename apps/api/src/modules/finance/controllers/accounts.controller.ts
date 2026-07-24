import { Controller, Get, Post, Body, Param, UseGuards, Req } from '@nestjs/common';
import { ChartOfAccountsService } from '../services/chart-of-accounts.service';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { AccountType } from '@prisma/client';

@Controller('finance/accounts')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class AccountsController {
  constructor(private readonly coaService: ChartOfAccountsService) {}

  @Get()
  @RequirePermissions('finance:read')
  async getChartOfAccounts(@Req() req: any) {
    const tenantId = req.user.tenantId;
    return this.coaService.getAccountHierarchy(tenantId);
  }

  @Post()
  @RequirePermissions('finance:write')
  async createAccount(@Req() req: any, @Body() body: { name: string; code: string; type: AccountType; description?: string; parentId?: string; currency?: string }) {
    const tenantId = req.user.tenantId;
    return this.coaService.createAccount(tenantId, body);
  }

  @Post('seed')
  @RequirePermissions('finance:admin')
  async seedAccounts(@Req() req: any) {
    const tenantId = req.user.tenantId;
    await this.coaService.seedDefaultChartOfAccounts(tenantId);
    return { success: true, message: 'Default Chart of Accounts seeded.' };
  }
}
