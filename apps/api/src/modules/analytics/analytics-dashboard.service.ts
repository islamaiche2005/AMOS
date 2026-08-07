import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { OrderStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class AnalyticsDashboardService {
  private readonly logger = new Logger(AnalyticsDashboardService.name);
  private cache = new Map<string, { data: any; expiresAt: number }>();

  constructor(private readonly prisma: PrismaService) {}

  async getDashboardAnalytics(tenantId: string, range: string, customStart?: string, customEnd?: string) {
    const cacheKey = `${tenantId}:${range}:${customStart || ''}:${customEnd || ''}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const { currentStart, currentEnd, previousStart, previousEnd, ttlSeconds } = this.calculateDateRange(range, customStart, customEnd);

    // Prepare queries
    const queries = {
      // Sales & Finance (Realized revenue - DELIVERED orders)
      currentRevenue: this.prisma.order.aggregate({
        where: { tenantId, status: OrderStatus.DELIVERED, deliveredAt: { gte: currentStart, lte: currentEnd } },
        _sum: { total: true, profit: true },
        _count: { id: true },
      }),
      previousRevenue: this.prisma.order.aggregate({
        where: { tenantId, status: OrderStatus.DELIVERED, deliveredAt: { gte: previousStart, lte: previousEnd } },
        _sum: { total: true },
      }),
      revenueSeries: this.prisma.order.findMany({
        where: { tenantId, status: OrderStatus.DELIVERED, deliveredAt: { gte: currentStart, lte: currentEnd } },
        select: { deliveredAt: true, total: true, profit: true },
      }),
      
      // Expenses / Costs - From realized orders (as we don't have separate expense model in this snapshot)
      // Actually we have totalCost in Order
      
      // Orders
      currentOrdersTotal: this.prisma.order.count({
        where: { tenantId, createdAt: { gte: currentStart, lte: currentEnd } },
      }),
      ordersSeries: this.prisma.order.findMany({
        where: { tenantId, createdAt: { gte: currentStart, lte: currentEnd } },
        select: { createdAt: true },
      }),
      ordersByStatus: this.prisma.order.groupBy({
        by: ['status'],
        where: { tenantId, createdAt: { gte: currentStart, lte: currentEnd } },
        _count: { status: true },
      }),

      // Customers
      newCustomers: this.prisma.customer.count({
        where: { tenantId, createdAt: { gte: currentStart, lte: currentEnd } },
      }),
      totalCustomers: this.prisma.customer.count({
        where: { tenantId, createdAt: { lte: currentEnd } }, // Up to current end
      }),
      customersSeries: this.prisma.customer.findMany({
        where: { tenantId, createdAt: { gte: currentStart, lte: currentEnd } },
        select: { createdAt: true },
      }),

      // Products
      topSelling: this.prisma.orderItem.groupBy({
        by: ['productId', 'productName'],
        where: { order: { tenantId, createdAt: { gte: currentStart, lte: currentEnd } } },
        _sum: { quantity: true, totalPrice: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }),
      worstSelling: this.prisma.orderItem.groupBy({
        by: ['productId', 'productName'],
        where: { order: { tenantId, createdAt: { gte: currentStart, lte: currentEnd } } },
        _sum: { quantity: true, totalPrice: true },
        orderBy: { _sum: { quantity: 'asc' } },
        take: 5,
      }),
      lowStock: this.prisma.inventory.count({
        where: { tenantId, status: 'LOW_STOCK' }, // or available <= minStockLevel
      }),

      // Shipping
      shippingOrders: this.prisma.order.findMany({
        where: { tenantId, createdAt: { gte: currentStart, lte: currentEnd } },
        select: { status: true, storeShippingProviderId: true, address: { select: { wilayaId: true } } },
      }),
    };

    const results = await Promise.allSettled(Object.values(queries));
    
    // Extract results safely
    let i = 0;
    const safeExtract = (index: number, fallback: any = null) => {
      const res = results[index];
      return res.status === 'fulfilled' ? res.value : fallback;
    };

    const currentRevenueRes = safeExtract(i++, { _sum: { total: 0, profit: 0 }, _count: { id: 0 } });
    const previousRevenueRes = safeExtract(i++, { _sum: { total: 0 } });
    const revenueSeriesRes = safeExtract(i++, []);
    const currentOrdersTotalRes = safeExtract(i++, 0);
    const ordersSeriesRes = safeExtract(i++, []);
    const ordersByStatusRes = safeExtract(i++, []);
    const newCustomersRes = safeExtract(i++, 0);
    const totalCustomersRes = safeExtract(i++, 0);
    const customersSeriesRes = safeExtract(i++, []);
    const topSellingRes = safeExtract(i++, []);
    const worstSellingRes = safeExtract(i++, []);
    const lowStockRes = safeExtract(i++, 0);
    const shippingOrdersRes = safeExtract(i++, []);

    const toNumber = (val: Decimal | null | undefined | number) => {
      if (!val) return 0;
      if (typeof val === 'number') return val;
      return val.toNumber();
    };

    // Sales metrics
    const revenue = toNumber(currentRevenueRes._sum?.total);
    const previousRevenue = toNumber(previousRevenueRes._sum?.total);
    const profit = toNumber(currentRevenueRes._sum?.profit);
    const aov = currentRevenueRes._count?.id > 0 ? revenue / currentRevenueRes._count.id : 0;
    
    // Time-series aggregation helper
    const bucketByDate = (arr: any[], dateField: string, valueFields: { field: string, type: 'count' | 'sum' | 'extract', extractField?: string }[]) => {
      const buckets = new Map<string, any>();
      for (const item of arr) {
        if (!item[dateField]) continue;
        const dateStr = item[dateField].toISOString().split('T')[0];
        if (!buckets.has(dateStr)) {
          const init: any = { date: dateStr };
          valueFields.forEach(vf => init[vf.field] = 0);
          buckets.set(dateStr, init);
        }
        const b = buckets.get(dateStr);
        valueFields.forEach(vf => {
          if (vf.type === 'count') b[vf.field] += 1;
          else if (vf.type === 'sum' && vf.extractField) b[vf.field] += toNumber(item[vf.extractField]);
        });
      }
      return Array.from(buckets.values()).sort((a, b) => a.date.localeCompare(b.date));
    };

    const revenueSeries = bucketByDate(revenueSeriesRes, 'deliveredAt', [
      { field: 'revenue', type: 'sum', extractField: 'total' }
    ]);
    const ordersSeries = bucketByDate(ordersSeriesRes, 'createdAt', [{ field: 'count', type: 'count' }]);
    const growthSeries = bucketByDate(customersSeriesRes, 'createdAt', [{ field: 'count', type: 'count' }]);
    
    const revenueTrend = bucketByDate(revenueSeriesRes, 'deliveredAt', [{ field: 'value', type: 'sum', extractField: 'total' }]);
    const profitTrend = bucketByDate(revenueSeriesRes, 'deliveredAt', [{ field: 'value', type: 'sum', extractField: 'profit' }]);
    // Use revenueSeriesRes to calculate AOV trend too
    const aovTrendData = bucketByDate(revenueSeriesRes, 'deliveredAt', [
      { field: 'revenue', type: 'sum', extractField: 'total' },
      { field: 'count', type: 'count' }
    ]).map((b: any) => ({
      date: b.date,
      value: b.count > 0 ? Number((b.revenue / b.count).toFixed(2)) : 0
    }));

    // Shipping calculations
    let deliveredCount = 0;
    let returnedCount = 0;
    const shippingByStatusMap = new Map<string, number>();
    const shippingByWilayaMap = new Map<string, number>();
    const shippingByCompanyMap = new Map<string, number>();

    for (const o of shippingOrdersRes) {
      if (o.status === OrderStatus.DELIVERED) deliveredCount++;
      if (o.status === OrderStatus.RETURNED) returnedCount++;

      shippingByStatusMap.set(o.status, (shippingByStatusMap.get(o.status) || 0) + 1);
      
      const wilayaId = o.address?.wilayaId;
      if (wilayaId) {
        shippingByWilayaMap.set(wilayaId, (shippingByWilayaMap.get(wilayaId) || 0) + 1);
      }

      const companyId = o.storeShippingProviderId;
      if (companyId) {
        shippingByCompanyMap.set(companyId, (shippingByCompanyMap.get(companyId) || 0) + 1);
      }
    }
    const resolvedCount = deliveredCount + returnedCount;
    const deliveryRate = resolvedCount > 0 ? (deliveredCount / resolvedCount) * 100 : 0;
    const returnRate = resolvedCount > 0 ? (returnedCount / resolvedCount) * 100 : 0;

    const data = {
      sales: {
        revenue,
        previousRevenue,
        revenueSeries
      },
      orders: {
        total: currentOrdersTotalRes,
        series: ordersSeries,
        byStatus: ordersByStatusRes.map((r: any) => ({ status: r.status, count: r._count.status }))
      },
      customers: {
        new: newCustomersRes,
        returning: Math.max(0, totalCustomersRes - newCustomersRes),
        growthSeries
      },
      products: {
        topSelling: topSellingRes.map((r: any) => ({
          productId: r.productId,
          productName: r.productName,
          quantity: toNumber(r._sum?.quantity),
          revenue: toNumber(r._sum?.totalPrice)
        })),
        worstSelling: worstSellingRes.map((r: any) => ({
          productId: r.productId,
          productName: r.productName,
          quantity: toNumber(r._sum?.quantity),
          revenue: toNumber(r._sum?.totalPrice)
        })),
        lowStock: lowStockRes
      },
      shipping: {
        deliveryRate: Number(deliveryRate.toFixed(2)),
        returnRate: Number(returnRate.toFixed(2)),
        byStatus: Array.from(shippingByStatusMap.entries()).map(([status, count]) => ({ status, count })),
        byWilaya: Array.from(shippingByWilayaMap.entries()).map(([wilayaId, count]) => ({ wilayaId, count })),
        byCompany: Array.from(shippingByCompanyMap.entries()).map(([companyId, count]) => ({ companyId, count })),
      },
      finance: {
        revenueTrend,
        expenseTrend: [], // Derived if we had costs query
        profitTrend,
        aovTrend: aovTrendData
      }
    };

    this.cache.set(cacheKey, { data, expiresAt: Date.now() + ttlSeconds * 1000 });
    return data;
  }

  private calculateDateRange(range: string, customStart?: string, customEnd?: string) {
    const now = new Date();
    let currentStart = new Date(now);
    let currentEnd = new Date(now);
    let previousStart = new Date(now);
    let previousEnd = new Date(now);
    let ttlSeconds = 60;

    currentStart.setUTCHours(0, 0, 0, 0);

    if (range === 'today') {
      ttlSeconds = 30;
      previousStart.setUTCDate(currentStart.getUTCDate() - 1);
      previousStart.setUTCHours(0, 0, 0, 0);
      previousEnd = new Date(previousStart);
      previousEnd.setUTCHours(23, 59, 59, 999);
    } else if (range === '7d') {
      ttlSeconds = 5 * 60;
      currentStart.setUTCDate(currentStart.getUTCDate() - 6);
      
      previousStart = new Date(currentStart);
      previousStart.setUTCDate(previousStart.getUTCDate() - 7);
      previousEnd = new Date(currentStart);
      previousEnd.setMilliseconds(-1);
    } else if (range === '30d') {
      ttlSeconds = 10 * 60;
      currentStart.setUTCDate(currentStart.getUTCDate() - 29);

      previousStart = new Date(currentStart);
      previousStart.setUTCDate(previousStart.getUTCDate() - 30);
      previousEnd = new Date(currentStart);
      previousEnd.setMilliseconds(-1);
    } else if (range === 'thisMonth') {
      ttlSeconds = 10 * 60;
      currentStart.setUTCDate(1);

      previousStart = new Date(currentStart);
      previousStart.setUTCMonth(previousStart.getUTCMonth() - 1);
      previousEnd = new Date(currentStart);
      previousEnd.setMilliseconds(-1);
    } else if (range === 'thisYear') {
      ttlSeconds = 30 * 60;
      currentStart.setUTCMonth(0, 1);

      previousStart = new Date(currentStart);
      previousStart.setUTCFullYear(previousStart.getUTCFullYear() - 1);
      previousEnd = new Date(currentStart);
      previousEnd.setMilliseconds(-1);
    } else if (range === 'custom' && customStart && customEnd) {
      ttlSeconds = 10 * 60;
      currentStart = new Date(customStart);
      currentEnd = new Date(customEnd);
      currentEnd.setUTCHours(23, 59, 59, 999);
      
      const duration = currentEnd.getTime() - currentStart.getTime();
      previousStart = new Date(currentStart.getTime() - duration);
      previousEnd = new Date(currentStart.getTime() - 1);
    } else {
      // Default fallback (e.g. 30d)
      ttlSeconds = 10 * 60;
      currentStart.setUTCDate(currentStart.getUTCDate() - 29);
      previousStart = new Date(currentStart);
      previousStart.setUTCDate(previousStart.getUTCDate() - 30);
      previousEnd = new Date(currentStart);
      previousEnd.setMilliseconds(-1);
    }

    return { currentStart, currentEnd, previousStart, previousEnd, ttlSeconds };
  }
}
