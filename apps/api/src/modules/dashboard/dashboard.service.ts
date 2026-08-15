import { Injectable, Logger } from '@nestjs/common';
import { ConfirmationStatus, FulfillmentStatus, ShipmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getStoreOperationalOverview(tenantId: string, storeId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const orderScope = { tenantId, storeId, deletedAt: null };
    const pendingFulfillmentStates = [
      FulfillmentStatus.UNALLOCATED,
      FulfillmentStatus.RESERVED,
      FulfillmentStatus.PICKING,
      FulfillmentStatus.PACKED,
    ];

    const [
      totalOrders,
      ordersToday,
      awaitingConfirmation,
      confirmed,
      fulfillmentPending,
      fulfillmentReady,
      shipmentsCreated,
      delivered,
      shortageItems,
      latestOrders,
    ] = await Promise.all([
      this.prisma.order.count({ where: orderScope }),
      this.prisma.order.count({ where: { ...orderScope, createdAt: { gte: today } } }),
      this.prisma.order.count({
        where: {
          ...orderScope,
          OR: [
            { confirmation: { is: null } },
            {
              confirmation: {
                is: {
                  status: {
                    in: [ConfirmationStatus.PENDING, ConfirmationStatus.ATTEMPTING],
                  },
                },
              },
            },
          ],
        },
      }),
      this.prisma.orderConfirmation.count({
        where: {
          tenantId,
          storeId,
          status: ConfirmationStatus.CONFIRMED,
          order: orderScope,
        },
      }),
      this.prisma.order.count({
        where: {
          ...orderScope,
          confirmation: {
            is: {
              status: {
                in: [ConfirmationStatus.CONFIRMED, ConfirmationStatus.NOT_REQUIRED],
              },
            },
          },
          OR: [
            { fulfillment: { is: null } },
            {
              fulfillment: {
                is: { status: { in: pendingFulfillmentStates } },
              },
            },
          ],
        },
      }),
      this.prisma.orderFulfillment.count({
        where: {
          tenantId,
          storeId,
          status: FulfillmentStatus.READY,
          order: orderScope,
        },
      }),
      this.prisma.shipment.count({
        where: { tenantId, order: { storeId, deletedAt: null } },
      }),
      this.prisma.shipment.count({
        where: {
          tenantId,
          canonicalStatus: ShipmentStatus.DELIVERED,
          order: { storeId, deletedAt: null },
        },
      }),
      this.prisma.fulfillmentItem.count({
        where: {
          tenantId,
          storeId,
          shortageQuantity: { gt: 0 },
          fulfillment: { order: orderScope },
        },
      }),
      this.prisma.order.findMany({
        where: orderScope,
        take: 10,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          orderNumber: true,
          status: true,
          total: true,
          currency: true,
          createdAt: true,
          address: { select: { customerName: true } },
          confirmation: { select: { status: true } },
          fulfillment: { select: { status: true } },
        },
      }),
    ]);

    return {
      scope: { storeId },
      metrics: {
        totalOrders,
        ordersToday,
        awaitingConfirmation,
        confirmed,
        fulfillmentPending,
        fulfillmentReady,
        shipmentsCreated,
        delivered,
        shortageItems,
      },
      latestOrders: latestOrders.map((order) => ({
        id: order.id,
        reference: order.orderNumber,
        commerceState: order.status,
        confirmationState: order.confirmation?.status ?? null,
        fulfillmentState: order.fulfillment?.status ?? null,
        total: Number(order.total),
        currency: order.currency,
        customerName: order.address?.customerName ?? null,
        createdAt: order.createdAt,
      })),
    };
  }

  async getOverview(tenantId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalOrdersResult,
      ordersTodayResult,
      orderStatusResult,
      revenueResult,
      expensesResult,
      totalCustomersResult,
      newCustomersTodayResult,
      returningCustomersResult,
      totalProductsResult,
      lowStockResult,
      bestSellingResult,
      shippingStatusResult,
      latestOrdersResult,
      topWilayasResult,
    ] = await Promise.allSettled([
      this.prisma.order.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.order.count({ where: { tenantId, deletedAt: null, createdAt: { gte: today } } }),
      this.prisma.order.groupBy({ by: ['status'], where: { tenantId, deletedAt: null }, _count: true }),
      this.prisma.order.aggregate({
        where: { tenantId, deletedAt: null, status: { in: ['DELIVERED', 'COMPLETED'] } },
        _sum: { total: true },
        _count: true,
      }),
      this.prisma.orderFinancial.aggregate({
        where: { order: { tenantId, deletedAt: null } },
        _sum: {
          productCost: true,
          shippingCost: true,
          packagingCost: true,
          confirmationCost: true,
          advertisingCost: true,
          netProfit: true,
        },
      }),
      this.prisma.customer.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.customer.count({ where: { tenantId, deletedAt: null, createdAt: { gte: today } } }),
      this.prisma.customer.count({ where: { tenantId, deletedAt: null, orderCount: { gt: 1 } } }),
      this.prisma.product.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.inventory.count({ where: { tenantId, status: { in: ['LOW_STOCK', 'OUT_OF_STOCK'] } } }),
      this.getBestSellingProducts(tenantId),
      this.prisma.shipment.groupBy({ by: ['status'], where: { tenantId }, _count: true }),
      this.prisma.order.findMany({
        where: { tenantId, deletedAt: null },
        take: 10,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          total: true,
          createdAt: true,
          customer: { select: { firstName: true, lastName: true } },
        },
      }),
      this.getTopWilayas(tenantId),
    ]);

    // Safe extractor: returns fallback on failure and logs warning
    const val = <T>(r: PromiseSettledResult<T>, fallback: T, label: string): T => {
      if (r.status === 'fulfilled') return r.value;
      this.logger.warn(`Dashboard query [${label}] failed: ${(r.reason as Error)?.message || r.reason}`);
      return fallback;
    };

    // Order status map
    const statusGroups = val(orderStatusResult, [] as any[], 'orderStatus');
    const sm: Record<string, number> = {};
    for (const g of statusGroups) sm[g.status] = g._count;

    // Revenue & AOV
    const revAgg = val(revenueResult, { _sum: { total: null }, _count: 0 } as any, 'revenue');
    const revenue = Number(revAgg._sum?.total || 0);
    const deliveredCount = revAgg._count || 0;

    // Expenses
    const expAgg = val(expensesResult, { _sum: {} } as any, 'expenses');
    const sums = expAgg._sum || {};
    const productCost = Number(sums.productCost || 0);
    const shippingCost = Number(sums.shippingCost || 0);
    const packagingCost = Number(sums.packagingCost || 0);
    const confirmationCost = Number(sums.confirmationCost || 0);
    const advertisingCost = Number(sums.advertisingCost || 0);
    const totalExpenses = productCost + shippingCost + packagingCost + confirmationCost + advertisingCost;

    // Shipping status map
    const shipGroups = val(shippingStatusResult, [] as any[], 'shippingStatus');
    const shipMap: Record<string, number> = {};
    for (const g of shipGroups) shipMap[g.status] = g._count;

    // Latest orders formatting
    const rawOrders = val(latestOrdersResult, [] as any[], 'latestOrders');
    const latestOrders = rawOrders.map((o: any) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      total: Number(o.total),
      createdAt: o.createdAt,
      customerName: o.customer
        ? `${o.customer.firstName || ''} ${o.customer.lastName || ''}`.trim() || '—'
        : '—',
    }));

    return {
      orders: {
        total: val(totalOrdersResult, 0, 'totalOrders'),
        today: val(ordersTodayResult, 0, 'ordersToday'),
        pending: (sm['PENDING'] || 0) + (sm['PENDING_CONFIRMATION'] || 0),
        confirmed: sm['CONFIRMED'] || 0,
        processing: (sm['PROCESSING'] || 0) + (sm['PACKED'] || 0) + (sm['READY_TO_SHIP'] || 0),
        shipped: (sm['SHIPPED'] || 0) + (sm['IN_TRANSIT'] || 0),
        delivered: (sm['DELIVERED'] || 0) + (sm['COMPLETED'] || 0),
        returned: sm['RETURNED'] || 0,
      },
      finance: {
        revenue,
        expenses: totalExpenses,
        netProfit: Number(sums.netProfit || 0),
        aov: deliveredCount > 0 ? Math.round(revenue / deliveredCount) : 0,
      },
      customers: {
        total: val(totalCustomersResult, 0, 'totalCustomers'),
        newToday: val(newCustomersTodayResult, 0, 'newCustomersToday'),
        returning: val(returningCustomersResult, 0, 'returningCustomers'),
      },
      products: {
        total: val(totalProductsResult, 0, 'totalProducts'),
        lowStock: val(lowStockResult, 0, 'lowStock'),
        bestSelling: val(bestSellingResult, [] as any[], 'bestSelling'),
      },
      shipping: {
        pending: (shipMap['PENDING'] || 0) + (shipMap['CREATED'] || 0) + (shipMap['WAITING_PICKUP'] || 0) + (shipMap['DRAFT'] || 0),
        delivered: shipMap['DELIVERED'] || 0,
        returned: (shipMap['RETURNING'] || 0) + (shipMap['RETURNED'] || 0),
      },
      latestOrders,
      topWilayas: val(topWilayasResult, [] as any[], 'topWilayas'),
    };
  }

  private async getBestSellingProducts(tenantId: string) {
    const results = await this.prisma.orderItem.groupBy({
      by: ['productName'],
      where: { order: { tenantId, deletedAt: null } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 5,
    });
    return results.map((r) => ({
      name: r.productName,
      totalSold: r._sum.quantity || 0,
    }));
  }

  private async getTopWilayas(tenantId: string) {
    const allByWilaya = await this.prisma.orderAddress.groupBy({
      by: ['wilayaId'],
      where: { tenantId },
      _count: { wilayaId: true },
      orderBy: { _count: { wilayaId: 'desc' } },
      take: 10,
    });

    if (allByWilaya.length === 0) return [];

    const wilayaIds = allByWilaya.map((o) => o.wilayaId);

    const [deliveredByWilaya, wilayas] = await Promise.all([
      this.prisma.orderAddress.groupBy({
        by: ['wilayaId'],
        where: {
          tenantId,
          wilayaId: { in: wilayaIds },
          order: { status: { in: ['DELIVERED', 'COMPLETED'] } },
        },
        _count: { wilayaId: true },
      }),
      this.prisma.wilaya.findMany({
        where: { id: { in: wilayaIds } },
        select: { id: true, nameAr: true, nameFr: true },
      }),
    ]);

    const deliveredMap: Record<string, number> = {};
    for (const d of deliveredByWilaya) deliveredMap[d.wilayaId] = d._count.wilayaId;

    const nameMap: Record<string, string> = {};
    for (const w of wilayas) nameMap[w.id] = w.nameAr || w.nameFr;

    return allByWilaya.map((o) => {
      const total = o._count.wilayaId;
      const delivered = deliveredMap[o.wilayaId] || 0;
      return {
        wilaya: nameMap[o.wilayaId] || 'Unknown',
        orders: total,
        deliveryRate: total > 0 ? Math.round((delivered / total) * 100) : 0,
      };
    });
  }
}
