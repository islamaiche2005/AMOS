import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GetAnalyticsDto, AnalyticsInterval } from './dto/get-analytics.dto';
import { OrderStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private parseDateRange(dto: GetAnalyticsDto) {
    let startDate = new Date();
    startDate.setUTCDate(startDate.getUTCDate() - 30);
    startDate.setUTCHours(0, 0, 0, 0);

    let endDate = new Date();

    if (dto.startDate) {
      startDate = new Date(dto.startDate);
    }
    if (dto.endDate) {
      endDate = new Date(dto.endDate);
    }

    if (startDate > endDate) {
      throw new BadRequestException('startDate cannot be after endDate');
    }

    return { startDate, endDate };
  }

  private toNumber(decimal: Decimal | null | undefined): number {
    return decimal ? decimal.toNumber() : 0;
  }

  async getOverview(tenantId: string, storeId: string, dto: GetAnalyticsDto) {
    const { startDate, endDate } = this.parseDateRange(dto);

    // Operational Metrics (filter by createdAt)
    const operationalOrders = await this.prisma.order.findMany({
      where: {
        tenantId,
        storeId,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: {
        id: true,
        status: true,
      },
    });

    let totalOrdersCount = 0;
    let deliveredCount = 0;
    let returnedCount = 0;
    let cancelledCount = 0;
    const allOrdersCount = operationalOrders.length;

    for (const order of operationalOrders) {
      if (order.status !== OrderStatus.CANCELLED) {
        totalOrdersCount++; // All non-cancelled placed orders representing operational volume
      }
      if (order.status === OrderStatus.DELIVERED) deliveredCount++;
      if (order.status === OrderStatus.RETURNED) returnedCount++;
      if (order.status === OrderStatus.CANCELLED) cancelledCount++;
    }

    const resolvedCount = deliveredCount + returnedCount;
    
    const deliveryRate = resolvedCount > 0 ? (deliveredCount / resolvedCount) * 100 : 0;
    const returnRate = resolvedCount > 0 ? (returnedCount / resolvedCount) * 100 : 0;
    const cancellationRate = allOrdersCount > 0 ? (cancelledCount / allOrdersCount) * 100 : 0;

    // Realized Metrics (filter by deliveredAt, only DELIVERED orders)
    const realizedOrders = await this.prisma.order.aggregate({
      where: {
        tenantId,
        storeId,
        status: OrderStatus.DELIVERED,
        deliveredAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      _sum: {
        total: true,
        totalCost: true,
        profit: true,
      },
      _count: {
        id: true,
      },
    });

    const totalRevenue = this.toNumber((realizedOrders._sum || {}).total);
    const totalCost = this.toNumber((realizedOrders._sum || {}).totalCost);
    const totalProfit = this.toNumber((realizedOrders._sum || {}).profit);
    const deliveredOrdersCount = (realizedOrders._count || {}).id;
    const averageOrderValue = deliveredOrdersCount > 0 ? totalRevenue / deliveredOrdersCount : 0;

    return {
      realized: {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalCost: Number(totalCost.toFixed(2)),
        totalProfit: Number(totalProfit.toFixed(2)),
        deliveredOrdersCount,
        averageOrderValue: Number(averageOrderValue.toFixed(2)),
      },
      operational: {
        totalOrdersCount,
        deliveryRate: Number(deliveryRate.toFixed(2)),
        returnRate: Number(returnRate.toFixed(2)),
        cancellationRate: Number(cancellationRate.toFixed(2)),
      },
      startDate,
      endDate,
    };
  }

  async getTrends(tenantId: string, storeId: string, dto: GetAnalyticsDto) {
    const { startDate, endDate } = this.parseDateRange(dto);
    const interval = dto.interval || AnalyticsInterval.DAY;

    const realizedOrders = await this.prisma.order.findMany({
      where: {
        tenantId,
        storeId,
        status: OrderStatus.DELIVERED,
        deliveredAt: { gte: startDate, lte: endDate },
      },
      select: {
        deliveredAt: true,
        total: true,
        profit: true,
      }
    });

    const operationalOrders = await this.prisma.order.findMany({
      where: {
        tenantId,
        storeId,
        createdAt: { gte: startDate, lte: endDate },
      },
      select: {
        createdAt: true,
        status: true,
      }
    });

    const buckets = new Map<string, any>();

    const getBucketKey = (date: Date) => {
      const d = new Date(date);
      if (interval === AnalyticsInterval.DAY) {
        return d.toISOString().split('T')[0];
      } else if (interval === AnalyticsInterval.MONTH) {
        return d.toISOString().substring(0, 7); // YYYY-MM
      } else if (interval === AnalyticsInterval.WEEK) {
        const day = d.getUTCDay();
        const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
        const monday = new Date(d);
        monday.setUTCDate(diff);
        return monday.toISOString().split('T')[0];
      }
      return d.toISOString().split('T')[0];
    };

    const getBucket = (key: string) => {
      if (!buckets.has(key)) {
        buckets.set(key, { date: key, revenue: 0, profit: 0, deliveredOrders: 0, newOrders: 0 });
      }
      return buckets.get(key)!;
    };

    for (const order of realizedOrders) {
      if (order.deliveredAt) {
        const key = getBucketKey(order.deliveredAt);
        const b = getBucket(key);
        b.revenue += this.toNumber(order.total);
        b.profit += this.toNumber(order.profit);
        b.deliveredOrders += 1;
      }
    }

    for (const order of operationalOrders) {
      if (order.status !== OrderStatus.CANCELLED) {
        const key = getBucketKey(order.createdAt);
        const b = getBucket(key);
        b.newOrders += 1;
      }
    }

    const data = Array.from(buckets.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(b => ({
        ...b,
        revenue: Number(b.revenue.toFixed(2)),
        profit: Number(b.profit.toFixed(2)),
      }));

    return data;
  }

  async getStatusDistribution(tenantId: string, storeId: string, dto: GetAnalyticsDto) {
    const { startDate, endDate } = this.parseDateRange(dto);

    const distribution = await this.prisma.order.groupBy({
      by: ['status'],
      where: {
        tenantId,
        storeId,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      _count: {
        id: true,
      },
    });

    const totalOrders = distribution.reduce((acc, curr) => acc + curr._count.id, 0);

    const data = distribution.map(item => ({
      status: item.status,
      count: item._count.id,
      percentage: totalOrders > 0 ? Number(((item._count.id / totalOrders) * 100).toFixed(2)) : 0,
    }));

    return data;
  }
}
