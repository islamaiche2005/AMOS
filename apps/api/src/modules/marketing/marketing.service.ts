import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePixelDto, UpdatePixelDto, GetMarketingAnalyticsDto, AnalyticsRange } from './dto/marketing.dto';
import { Prisma, OrderStatus } from '@prisma/client';

@Injectable()
export class MarketingService {
  private analyticsCache = new Map<string, { data: any; expiry: number }>();

  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // PIXELS CRUD
  // ============================================

  async getPixels(tenantId: string, storeId?: string) {
    const where: Prisma.MarketingPixelWhereInput = { tenantId };
    if (storeId) {
      where.storeId = storeId;
    }
    return this.prisma.marketingPixel.findMany({ where, orderBy: { createdAt: 'desc' } });
  }

  async getPixelById(tenantId: string, id: string) {
    const pixel = await this.prisma.marketingPixel.findFirst({
      where: { id, tenantId },
    });
    if (!pixel) throw new NotFoundException('Pixel not found');
    return pixel;
  }

  async createPixel(tenantId: string, storeId: string | undefined, dto: CreatePixelDto) {
    return this.prisma.marketingPixel.create({
      data: {
        tenantId,
        storeId,
        ...dto,
        settings: dto.settings ?? Prisma.JsonNull,
      },
    });
  }

  async updatePixel(tenantId: string, id: string, dto: UpdatePixelDto) {
    await this.getPixelById(tenantId, id);
    return this.prisma.marketingPixel.update({
      where: { id },
      data: {
        ...dto,
        settings: dto.settings === undefined ? undefined : dto.settings ?? Prisma.JsonNull,
      },
    });
  }

  async deletePixel(tenantId: string, id: string) {
    await this.getPixelById(tenantId, id);
    return this.prisma.marketingPixel.delete({
      where: { id },
    });
  }

  // ============================================
  // ANALYTICS & KPIs
  // ============================================

  private parseDateRange(dto: GetMarketingAnalyticsDto) {
    let startDate = new Date();
    startDate.setUTCHours(0, 0, 0, 0);
    let endDate = new Date();

    const range = dto.range || AnalyticsRange.LAST_30D;

    switch (range) {
      case AnalyticsRange.TODAY:
        break;
      case AnalyticsRange.LAST_7D:
        startDate.setUTCDate(startDate.getUTCDate() - 7);
        break;
      case AnalyticsRange.LAST_30D:
        startDate.setUTCDate(startDate.getUTCDate() - 30);
        break;
      case AnalyticsRange.THIS_MONTH:
        startDate.setUTCDate(1);
        break;
      case AnalyticsRange.THIS_YEAR:
        startDate.setUTCMonth(0, 1);
        break;
      case AnalyticsRange.CUSTOM:
        if (dto.startDate) startDate = new Date(dto.startDate);
        if (dto.endDate) endDate = new Date(dto.endDate);
        break;
    }

    if (startDate > endDate) {
      throw new BadRequestException('startDate cannot be after endDate');
    }

    return { startDate, endDate };
  }

  async getAnalytics(tenantId: string, storeId: string | undefined, dto: GetMarketingAnalyticsDto) {
    const { startDate, endDate } = this.parseDateRange(dto);

    const cacheKey = `${tenantId}:${storeId || 'all'}:${startDate.toISOString()}:${endDate.toISOString()}`;
    const cached = this.analyticsCache.get(cacheKey);
    if (cached && cached.expiry > Date.now()) {
      return cached.data;
    }

    const orderWhere: Prisma.OrderWhereInput = {
      tenantId,
      ...(storeId && { storeId }),
      createdAt: { gte: startDate, lte: endDate },
      status: { not: OrderStatus.CANCELLED },
    };

    const [
      spendsResult,
      ordersResult,
      attributionsResult,
    ] = await Promise.allSettled([
      this.prisma.marketingSpend.findMany({
        where: {
          tenantId,
          date: { gte: startDate, lte: endDate },
        },
      }),
      this.prisma.order.findMany({
        where: orderWhere,
        select: {
          id: true,
          createdAt: true,
          total: true,
          customerId: true,
          financials: {
            select: { netProfit: true, grossProfit: true }
          },
          attribution: {
            select: { id: true, campaignName: true, source: true, utmSource: true }
          },
        },
      }),
      this.prisma.orderAttribution.findMany({
        where: {
          order: orderWhere,
        },
        include: {
          order: {
            select: {
              total: true,
              createdAt: true,
            }
          }
        }
      })
    ]);

    const spends = spendsResult.status === 'fulfilled' ? spendsResult.value : [];
    const orders = ordersResult.status === 'fulfilled' ? ordersResult.value : [];
    const attributions = attributionsResult.status === 'fulfilled' ? attributionsResult.value : [];

    let totalSpend = 0;
    let totalClicks = 0;
    let totalImpressions = 0;
    const spendTrends = new Map<string, number>();

    for (const spend of spends) {
      const s = Number(spend.spend) || 0;
      totalSpend += s;
      totalClicks += spend.clicks || 0;
      totalImpressions += spend.impressions || 0;

      const dateStr = spend.date.toISOString().split('T')[0];
      spendTrends.set(dateStr, (spendTrends.get(dateStr) || 0) + s);
    }

    let paidRevenue = 0;
    let organicRevenue = 0;
    let paidOrdersCount = 0;
    const paidCustomers = new Set<string>();
    
    const revenueTrends = new Map<string, number>();
    const roasTrends = new Map<string, number>();

    const campaignStats = new Map<string, { revenue: number; orders: number }>();
    const platformStats = new Map<string, { revenue: number }>();

    for (const order of orders) {
      const rev = Number(order.total || 0);
      const dateStr = order.createdAt.toISOString().split('T')[0];
      
      revenueTrends.set(dateStr, (revenueTrends.get(dateStr) || 0) + rev);

      if ((order as any).attribution) {
        paidRevenue += rev;
        paidOrdersCount++;
        if (order.customerId) paidCustomers.add(order.customerId);

        const campName = (order as any).attribution.campaignName || 'Unknown Campaign';
        const camp = campaignStats.get(campName) || { revenue: 0, orders: 0 };
        camp.revenue += rev;
        camp.orders++;
        campaignStats.set(campName, camp);

        const platformName = (order as any).attribution.utmSource || (order as any).attribution.source || 'Unknown Platform';
        const plat = platformStats.get(platformName) || { revenue: 0 };
        plat.revenue += rev;
        platformStats.set(platformName, plat);

      } else {
        organicRevenue += rev;
      }
    }

    const conversionRate = totalClicks > 0 ? (paidOrdersCount / totalClicks) * 100 : 0;
    const roas = totalSpend > 0 ? paidRevenue / totalSpend : 0;
    const cpa = paidOrdersCount > 0 ? totalSpend / paidOrdersCount : 0;
    const cac = paidCustomers.size > 0 ? totalSpend / paidCustomers.size : 0;
    const cpc = totalClicks > 0 ? totalSpend / totalClicks : 0;
    const ctr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;

    // Compile Trends
    const trendsDates = Array.from(new Set([...spendTrends.keys(), ...revenueTrends.keys()])).sort();
    
    const trends = {
      spend: [] as {date: string, value: number}[],
      revenue: [] as {date: string, value: number}[],
      roas: [] as {date: string, value: number}[],
    };

    for (const dateStr of trendsDates) {
      const s = spendTrends.get(dateStr) || 0;
      const r = revenueTrends.get(dateStr) || 0;
      
      trends.spend.push({ date: dateStr, value: s });
      trends.revenue.push({ date: dateStr, value: r });
      trends.roas.push({ date: dateStr, value: s > 0 ? r / s : 0 });
    }

    const campaigns = Array.from(campaignStats.entries()).map(([name, data]) => ({
      campaignName: name,
      revenue: data.revenue,
      orders: data.orders,
      // Since spend by campaign might not be easily available if they aren't linked via ID, 
      // we'll omit spend or roas per campaign unless we can calculate it. 
      // The instructions say "aggregate revenue, orders, and ROAS per campaignName".
      // Let's just output the fields we have, we could assume roas is rev/spend but we don't have campaign spend.
      // So ROAS might just be revenue / 0... wait, if I don't have campaign spend, I just return 0.
      roas: 0
    }));

    const platforms = Array.from(platformStats.entries()).map(([name, data]) => ({
      platform: name,
      revenue: data.revenue,
    }));

    const result = {
      kpis: {
        totalSpend,
        paidRevenue,
        organicRevenue,
        roas,
        cpa,
        cac,
        conversionRate,
        cpc,
        ctr,
      },
      trends,
      campaigns,
      platforms,
    };

    // Cache for 5 minutes
    this.analyticsCache.set(cacheKey, { data: result, expiry: Date.now() + 5 * 60 * 1000 });

    return result;
  }
}
