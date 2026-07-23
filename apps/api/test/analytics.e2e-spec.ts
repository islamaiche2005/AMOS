import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { OrderStatus, DeliveryType } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';

describe('Analytics API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authContext: TestAuthContext;

  let otherStoreId: string;
  let providerId: string;
  let wilayaId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = await setupTestApp(moduleFixture);
    prisma = app.get(PrismaService);

    await clearDatabase(prisma);

    authContext = await createTestAuthContext(app, prisma, {
      tenantName: 'Analytics Tenant',
      storeName: 'Analytics Store',
      userEmail: 'analytics@example.com',
    });

    const wilaya = await prisma.wilaya.create({
      data: { id: '16', code: 16, nameAr: 'Alger', nameFr: 'Alger', nameEn: 'Algiers' },
    });
    wilayaId = wilaya.id;

    const otherStore = await prisma.store.create({
      data: {
        tenantId: authContext.tenantId,
        name: 'Empty Store',
        slug: 'empty-store',
      }
    });
    otherStoreId = otherStore.id;

    await prisma.userStoreAccess.create({
      data: { membershipId: authContext.membershipId, storeId: otherStoreId },
    });

    let shippingProvider = await prisma.shippingProvider.findUnique({
      where: { code: 'MANUAL' }
    });
    if (!shippingProvider) {
      shippingProvider = await prisma.shippingProvider.create({
        data: { code: 'MANUAL', name: 'Manual Delivery' }
      });
    }

    const storeProvider = await prisma.storeShippingProvider.create({
      data: {
        tenantId: authContext.tenantId,
        storeId: authContext.storeId,
        shippingProviderId: shippingProvider!.id,
      }
    });
    providerId = storeProvider.id;

    await prisma.shippingRate.create({
      data: {
        tenantId: authContext.tenantId,
        storeId: authContext.storeId,
        storeShippingProviderId: storeProvider.id,
        wilayaId: wilaya.id,
        homeDeliveryPrice: 500,
        officeDeliveryPrice: 300,
      }
    });
  });

  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  async function seedOrders() {
    const now = new Date();
    // Use an hour safely in the past but still "today" UTC (if possible), or just use `now` minus some hours
    // To ensure it doesn't cross midnight UTC unpredictably, we can just use `now` for today, and `now - 24h` for yesterday.
    const today = new Date(now.getTime() - 1000 * 60 * 5); // 5 minutes ago

    const yesterday = new Date(today.getTime() - 1000 * 60 * 60 * 24); // 24 hours ago

    const outOfRange = new Date(today);
    outOfRange.setUTCDate(outOfRange.getUTCDate() - 40);

    const orders = [
      {
        orderNumber: 'ORD-1',
        status: OrderStatus.DELIVERED,
        createdAt: today,
        deliveredAt: today,
        total: new Decimal(1500),
        totalCost: new Decimal(1000),
        profit: new Decimal(500),
      },
      {
        orderNumber: 'ORD-2',
        status: OrderStatus.DELIVERED,
        createdAt: yesterday,
        deliveredAt: today,
        total: new Decimal(2000),
        totalCost: new Decimal(1500),
        profit: new Decimal(500),
      },
      {
        orderNumber: 'ORD-3',
        status: OrderStatus.RETURNED,
        createdAt: today,
        total: new Decimal(1000),
        totalCost: new Decimal(800),
        profit: new Decimal(200),
      },
      {
        orderNumber: 'ORD-4',
        status: OrderStatus.CANCELLED,
        createdAt: today,
        total: new Decimal(500),
        totalCost: new Decimal(300),
        profit: new Decimal(200),
      },
      {
        orderNumber: 'ORD-OUT',
        status: OrderStatus.DELIVERED,
        createdAt: outOfRange,
        deliveredAt: outOfRange,
        total: new Decimal(5000),
        totalCost: new Decimal(4000),
        profit: new Decimal(1000),
      },
    ];

    for (const data of orders) {
      await prisma.order.create({
        data: {
          tenantId: authContext.tenantId,
          storeId: authContext.storeId,
          orderNumber: data.orderNumber,
          status: data.status,
          storeShippingProviderId: providerId,
          deliveryType: DeliveryType.HOME,
          shippingCost: 500,
          subtotal: data.total.sub(500),
          total: data.total,
          totalCost: data.totalCost,
          profit: data.profit,
          createdAt: data.createdAt,
          deliveredAt: data.deliveredAt,
        }
      });
    }
  }

  describe('GET /stores/:storeId/analytics/overview', () => {
    it('should reject unauthenticated requests (401)', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/stores/${authContext.storeId}/analytics/overview`)
        .expect(401);
    });

    it('should return 404 for non-existent store (cross-tenant access simulation)', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/stores/00000000-0000-0000-0000-000000000000/analytics/overview`)
        .set(getAuthHeaders(authContext))
        .expect(404);
    });

    it('should return zeroed metrics for an empty store (200)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${otherStoreId}/analytics/overview`)
        .set(getAuthHeaders(authContext))
        .expect(200);

      expect(res.body.data.realized.totalRevenue).toBe(0);
      expect(res.body.data.operational.totalOrdersCount).toBe(0);
    });

    it('should accurately aggregate revenue, cost, and profit for a store with multiple orders (200)', async () => {
      await seedOrders();

      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${authContext.storeId}/analytics/overview`)
        .set(getAuthHeaders(authContext))
        .expect(200);

      const data = res.body.data;
      
      expect(data.realized.totalRevenue).toBe(3500);
      expect(data.realized.totalCost).toBe(2500);
      expect(data.realized.totalProfit).toBe(1000);
      expect(data.realized.deliveredOrdersCount).toBe(2);
      expect(data.realized.averageOrderValue).toBe(1750); 

      expect(data.operational.totalOrdersCount).toBe(3);
      expect(data.operational.deliveryRate).toBeCloseTo(66.67);
      expect(data.operational.returnRate).toBeCloseTo(33.33);
      expect(data.operational.cancellationRate).toBeCloseTo(25.0);
    });

    it('should correctly filter metrics within a specific startDate and endDate range (200)', async () => {
      // The order was seeded exactly 24 hours ago relative to seedOrders execution.
      // We bracket it with 25 hours ago and 23 hours ago to avoid ms-level precision mismatches.
      const startDate = new Date(Date.now() - 1000 * 60 * 60 * 25).toISOString(); // 25h ago
      const endDate = new Date(Date.now() - 1000 * 60 * 60 * 23).toISOString(); // 23h ago


      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${authContext.storeId}/analytics/overview?startDate=${startDate}&endDate=${endDate}`)
        .set(getAuthHeaders(authContext))
        .expect(200);

      const data = res.body.data;
      expect(data.realized.totalRevenue).toBe(0);
      expect(data.operational.totalOrdersCount).toBe(1);
    });

    it('should return 400 if startDate > endDate', async () => {
      const today = new Date().toISOString();
      const yesterday = new Date(Date.now() - 86400000).toISOString();

      await request(app.getHttpServer())
        .get(`/api/v1/stores/${authContext.storeId}/analytics/overview?startDate=${today}&endDate=${yesterday}`)
        .set(getAuthHeaders(authContext))
        .expect(400);
    });
  });

  describe('GET /stores/:storeId/analytics/trends', () => {
    it('should return accurate time-series arrays grouped by date (200)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${authContext.storeId}/analytics/trends?interval=day`)
        .set(getAuthHeaders(authContext))
        .expect(200);

      const data = res.body.data;
      expect(Array.isArray(data)).toBe(true);
      
      const yesterdayData = data.find((d: any) => d.newOrders === 1);
      const todayData = data.find((d: any) => d.deliveredOrders === 2);

      expect(yesterdayData).toBeDefined();
      expect(todayData).toBeDefined();
      expect(todayData.revenue).toBe(3500);
    });
  });

  describe('GET /stores/:storeId/analytics/order-status-distribution', () => {
    it('should correctly aggregate the distribution of order statuses (200)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${authContext.storeId}/analytics/order-status-distribution`)
        .set(getAuthHeaders(authContext))
        .expect(200);

      const data = res.body.data;
      
      const delivered = data.find((d: any) => d.status === 'DELIVERED');
      const returned = data.find((d: any) => d.status === 'RETURNED');
      const cancelled = data.find((d: any) => d.status === 'CANCELLED');

      expect(delivered.count).toBe(2);
      expect(delivered.percentage).toBe(50.0);
      expect(returned.count).toBe(1);
      expect(returned.percentage).toBe(25.0);
      expect(cancelled.count).toBe(1);
      expect(cancelled.percentage).toBe(25.0);
    });
  });
});
