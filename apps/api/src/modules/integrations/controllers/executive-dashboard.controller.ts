import { Controller, Get, UseGuards, Request, Logger } from '@nestjs/common';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PrismaService } from '../../../prisma/prisma.service';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Permissions } from '@amos/shared';

@Controller('analytics/executive')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class ExecutiveDashboardController {
  private readonly logger = new Logger(ExecutiveDashboardController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get('today')
  @RequirePermissions(Permissions.ANALYTICS_READ)
  async getTodayMetrics(@Request() req: any) {
    const tenantId = req.user.tenantId;
    
    // Get orders from today
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const orders = await this.prisma.order.findMany({
      where: {
        tenantId,
        createdAt: { gte: today },
      },
      include: {
        financials: true,
      },
    });

    let totalRevenue = 0;
    let netProfit = 0;
    let totalAdCost = 0;

    orders.forEach(order => {
      totalRevenue += Number(order.total || 0);
      if (order.financials) {
        netProfit += Number(order.financials.netProfit || 0);
        totalAdCost += Number(order.financials.advertisingCost || 0);
      }
    });

    const roas = totalAdCost > 0 ? totalRevenue / totalAdCost : 0;
    const cpa = orders.length > 0 ? totalAdCost / orders.length : 0;
    
    return {
      revenue: totalRevenue,
      netProfit,
      adCost: totalAdCost,
      roas,
      cpa,
      orders: orders.length,
    };
  }
}
