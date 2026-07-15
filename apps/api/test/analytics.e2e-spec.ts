import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { OrderStatus, DeliveryType } from '@prisma/client';
import { AuthService } from '../src/modules/auth/auth.service';
import { hash } from 'bcrypt';
import { Decimal } from '@prisma/client/runtime/library';

describe('Analytics API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;

  let ownerToken: string;
  let tenantId: string;
  let storeId: string;
  let otherStoreId: string;
  let providerId: string;
  let wilayaId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.setGlobalPrefix('api');

    const cookieParser = require('cookie-parser');
    app.use(cookieParser());

    const { TransformInterceptor } = require('../src/common/interceptors/transform.interceptor');
    const { HttpExceptionFilter } = require('../src/common/filters/http-exception.filter');
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();

    prisma = app.get(PrismaService);
    authService = app.get(AuthService);

    await prisma.shipmentStatusHistory.deleteMany();
    await prisma.shipment.deleteMany();
    await prisma.orderStatusHistory.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.shippingRate.deleteMany();
    await prisma.storeShippingProvider.deleteMany();
    await prisma.store.deleteMany();
    await prisma.tenantMembership.deleteMany();
    await prisma.user.deleteMany();
    await prisma.tenant.deleteMany();
    await prisma.plan.deleteMany();
    await prisma.wilaya.deleteMany();

    const wilaya = await prisma.wilaya.create({
      data: { id: '16', code: 16, nameAr: 'Alger', nameFr: 'Alger', nameEn: 'Algiers' },
    });
    wilayaId = wilaya.id;

    const plan = await prisma.plan.create({
      data: { name: 'Pro Plan', slug: 'pro', price: 0 }
    });

    const tenant = await prisma.tenant.create({
      data: { name: 'Analytics Tenant', slug: 'analytics-tenant', planId: plan.id },
    });
    tenantId = tenant.id;

    const hashedPw = await hash('TestPassword123!', 10);

    const user = await prisma.user.create({
      data: {
        email: 'analytics@example.com',
        passwordHash: hashedPw,
        firstName: 'Test',
        lastName: 'User',
        memberships: {
          create: { tenantId: tenant.id, role: 'OWNER' }
        }
      },
    });

    const loginRes = await request(app.getHttpServer()).post('/api/v1/auth/login')
      .send({ email: 'analytics@example.com', password: 'TestPassword123!', tenantId: tenant.id });
    

    ownerToken = loginRes.headers['set-cookie']?.find((c: string) => c.startsWith('amos-access-token'))?.split(';')[0];

    const store = await prisma.store.create({
      data: { tenantId, name: 'Analytics Store', slug: 'analytics-store' },
    });
    storeId = store.id;

    const otherStore = await prisma.store.create({
      data: { tenantId, name: 'Other Store', slug: 'other-store' },
    });
    otherStoreId = otherStore.id;

    const shippingProvider = await prisma.shippingProvider.findUnique({
      where: { code: 'MANUAL' }
    });

    const storeProvider = await prisma.storeShippingProvider.create({
      data: {
        tenantId,
        storeId,
        shippingProviderId: shippingProvider!.id,
      }
    });
    providerId = storeProvider.id;

    await prisma.shippingRate.create({
      data: {
        tenantId,
        storeId,
        storeShippingProviderId: storeProvider.id,
        wilayaId: wilaya.id,
        homeDeliveryPrice: 500,
        officeDeliveryPrice: 300,
      }
    });
  });

  afterAll(async () => {
    await app.close();
  });

  async function seedOrders() {
    const today = new Date();
    today.setUTCHours(12, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);

    const outOfRange = new Date(today);
    outOfRange.setUTCDate(outOfRange.getUTCDate() - 40);

    const orders = [
      {
        orderNumber: 'ORD-1',
        status: OrderStatus.DELIVERED,
        createdAt: today,
        deliveredAt: today,
        totalPrice: new Decimal(1500),
        totalCost: new Decimal(1000),
        profit: new Decimal(500),
      },
      {
        orderNumber: 'ORD-2',
        status: OrderStatus.DELIVERED,
        createdAt: yesterday,
        deliveredAt: today,
        totalPrice: new Decimal(2000),
        totalCost: new Decimal(1500),
        profit: new Decimal(500),
      },
      {
        orderNumber: 'ORD-3',
        status: OrderStatus.RETURNED,
        createdAt: today,
        totalPrice: new Decimal(1000),
        totalCost: new Decimal(800),
        profit: new Decimal(200),
      },
      {
        orderNumber: 'ORD-4',
        status: OrderStatus.CANCELLED,
        createdAt: today,
        totalPrice: new Decimal(500),
        totalCost: new Decimal(300),
        profit: new Decimal(200),
      },
      {
        orderNumber: 'ORD-OUT',
        status: OrderStatus.DELIVERED,
        createdAt: outOfRange,
        deliveredAt: outOfRange,
        totalPrice: new Decimal(5000),
        totalCost: new Decimal(4000),
        profit: new Decimal(1000),
      },
    ];

    for (const data of orders) {
      await prisma.order.create({
        data: {
          tenantId,
          storeId,
          orderNumber: data.orderNumber,
          status: data.status,
          customerName: 'Customer',
          customerPhone: '0555555555',
          customerPhoneRaw: '0555555555',
          customerAddress: 'Addr',
          wilayaId: wilayaId,
          storeShippingProviderId: providerId,
          deliveryType: DeliveryType.HOME,
          deliveryPrice: 500,
          subtotal: data.totalPrice.sub(500),
          totalPrice: data.totalPrice,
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
        .get(`/api/v1/stores/${storeId}/analytics/overview`)
        .expect(401);
    });

    it('should return 404 for non-existent store (cross-tenant access simulation)', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/stores/00000000-0000-0000-0000-000000000000/analytics/overview`)
        .set('Cookie', [ownerToken])
        .expect(404);
    });

    it('should return zeroed metrics for an empty store (200)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${otherStoreId}/analytics/overview`)
        .set('Cookie', [ownerToken])
        .expect(200);

      expect(res.body.data.realized.totalRevenue).toBe(0);
      expect(res.body.data.operational.totalOrdersCount).toBe(0);
    });

    it('should accurately aggregate revenue, cost, and profit for a store with multiple orders (200)', async () => {
      await seedOrders();

      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeId}/analytics/overview`)
        .set('Cookie', [ownerToken])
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
      const today = new Date();
      today.setUTCHours(12, 0, 0, 0);

      const yesterday = new Date(today);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      
      const startDate = yesterday.toISOString();
      const endDate = yesterday.toISOString();

      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeId}/analytics/overview?startDate=${startDate}&endDate=${endDate}`)
        .set('Cookie', [ownerToken])
        .expect(200);

      const data = res.body.data;
      expect(data.realized.totalRevenue).toBe(0);
      expect(data.operational.totalOrdersCount).toBe(1);
    });

    it('should return 400 if startDate > endDate', async () => {
      const today = new Date().toISOString();
      const yesterday = new Date(Date.now() - 86400000).toISOString();

      await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeId}/analytics/overview?startDate=${today}&endDate=${yesterday}`)
        .set('Cookie', [ownerToken])
        .expect(400);
    });
  });

  describe('GET /stores/:storeId/analytics/trends', () => {
    it('should return accurate time-series arrays grouped by date (200)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeId}/analytics/trends?interval=day`)
        .set('Cookie', [ownerToken])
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
        .get(`/api/v1/stores/${storeId}/analytics/order-status-distribution`)
        .set('Cookie', [ownerToken])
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
