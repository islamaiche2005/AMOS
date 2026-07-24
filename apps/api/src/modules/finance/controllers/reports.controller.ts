import { Controller, Get, UseGuards, Req, Query, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { AccountType } from '@prisma/client';

@Controller('finance/reports')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('trial-balance')
  @RequirePermissions('finance:read')
  async getTrialBalance(@Req() req: any) {
    const tenantId = req.user.tenantId;

    const accounts = await this.prisma.financialAccount.findMany({
      where: { tenantId },
      select: { code: true, name: true, type: true, balance: true },
      orderBy: { code: 'asc' }
    });

    let totalDebits = 0;
    let totalCredits = 0;

    const items = accounts.map(acc => {
      const balance = acc.balance.toNumber();
      let debit = 0;
      let credit = 0;

      if (acc.type === AccountType.ASSET || acc.type === AccountType.EXPENSE) {
        if (balance >= 0) debit = balance;
        else credit = Math.abs(balance);
      } else {
        if (balance >= 0) credit = balance;
        else debit = Math.abs(balance);
      }

      totalDebits += debit;
      totalCredits += credit;

      return { ...acc, debit, credit };
    });

    return {
      items,
      totals: { debit: totalDebits, credit: totalCredits },
      isBalanced: Math.abs(totalDebits - totalCredits) < 0.01 // Floating point tolerance
    };
  }

  @Get('profit-and-loss')
  @RequirePermissions('finance:read')
  async getProfitAndLoss(@Req() req: any, @Query('startDate') startDate: string, @Query('endDate') endDate: string) {
    const tenantId = req.user.tenantId;
    if (!startDate || !endDate) {
      throw new BadRequestException('startDate and endDate are required');
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    // Using live aggregation. In reality, you'd use snapshots for large dates
    const revenueLines = await this.prisma.journalLine.aggregate({
      where: {
        tenantId,
        account: { type: AccountType.REVENUE },
        entry: { date: { gte: start, lte: end }, status: 'POSTED' }
      },
      _sum: { credit: true, debit: true }
    });

    const expenseLines = await this.prisma.journalLine.aggregate({
      where: {
        tenantId,
        account: { type: AccountType.EXPENSE },
        entry: { date: { gte: start, lte: end }, status: 'POSTED' }
      },
      _sum: { debit: true, credit: true }
    });

    // Revenue = Credits - Debits
    const totalRevenue = (revenueLines._sum.credit?.toNumber() || 0) - (revenueLines._sum.debit?.toNumber() || 0);
    // Expenses = Debits - Credits
    const totalExpenses = (expenseLines._sum.debit?.toNumber() || 0) - (expenseLines._sum.credit?.toNumber() || 0);
    const netProfit = totalRevenue - totalExpenses;

    return {
      period: { start, end },
      totalRevenue,
      totalExpenses,
      netProfit,
    };
  }
}
