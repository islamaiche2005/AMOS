import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { OrderStatus, ShipmentStatus } from '@prisma/client';
import { hash } from 'bcrypt';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';

describe('Shipping & Delivery Module (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let authA: TestAuthContext;
  let authB: TestAuthContext;
  let noPermAuth: TestAuthContext;

  // Global entities
  let manualProviderId: string;
  let _otherGlobalProviderId: string;
  let wilayaId: string;

  let tenantAId: string, storeAId: string;
  let tenantBId: string, storeBId: string;

  // Tenant A specific entities
  let warehouseAId: string;
  let storeProviderId: string;
  let _rateId: string;
  let productId: string, variantId: string;
  let orderId: string;

  const req = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, auth: TestAuthContext | null = null) => {
    const r = request(app.getHttpServer())[method](url);
    if (auth) {
      const headers = getAuthHeaders(auth);
      for (const [key, value] of Object.entries(headers)) {
        r.set(key, value as string);
      }
    }
    return r;
  };

  const reqA = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, data?: unknown) => {
    let r = req(method, url, authA);
    if (data) r = r.send(data);
    return r;
  };

  const reqB = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, data?: unknown) => {
    let r = req(method, url, authB);
    if (data) r = r.send(data);
    return r;
  };

  const reqNoPerm = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, data?: unknown) => {
    let r = req(method, url, noPermAuth);
    if (data) r = r.send(data);
    return r;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = await setupTestApp(moduleFixture);
    prisma = app.get(PrismaService);
    
    await clearDatabase(prisma);

    authA = await createTestAuthContext(app, prisma, {
      tenantName: 'Tenant A Shipping',
      storeName: 'Store A Shipping',
      userEmail: 'admin-a@amos.dz'
    });

    authB = await createTestAuthContext(app, prisma, {
      tenantName: 'Tenant B Shipping',
      storeName: 'Store B Shipping',
      userEmail: 'admin-b@amos.dz'
    });

    const pwd = await hash('password123', 10);
    const noPermUser = await prisma.user.create({
      data: { email: 'noperm@amos.dz', passwordHash: pwd, firstName: 'No', lastName: 'Perm' },
    });

    const noPermMembership = await prisma.tenantMembership.create({
      data: { userId: noPermUser.id, tenantId: authA.tenantId },
    });

    await prisma.userStoreAccess.create({
      data: { membershipId: noPermMembership.id, storeId: authA.storeId },
    });

    const noPermRole = await prisma.role.create({
      data: { tenantId: authA.tenantId, name: 'NoPermRole', isSystem: false }
    });
    
    await prisma.membershipRole.create({
      data: { membershipId: noPermMembership.id, roleId: noPermRole.id }
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'noperm@amos.dz', password: 'password123', tenantId: authA.tenantId });

    let noPermToken = '';
    const cookies = loginRes.headers['set-cookie'] || [];
    const tokenCookie = cookies.find((c: string) => c.startsWith('amos-access-token'));
    if (tokenCookie) noPermToken = tokenCookie.split(';')[0];

    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    const noPermCsrf = csrfRes.body?.data?.csrfToken || '';

    noPermAuth = {
      tenantId: authA.tenantId,
      storeId: authA.storeId,
      userId: noPermUser.id,
      membershipId: noPermMembership.id,
      accessToken: noPermToken,
      csrfToken: noPermCsrf,
    };

    // Global entities
    let manualProvider = await prisma.shippingProvider.findFirst({ where: { code: 'MANUAL' } });
    if (!manualProvider) {
      manualProvider = await prisma.shippingProvider.create({
        data: { name: 'Manual Delivery', code: 'MANUAL', isActive: true }
      });
    }
    manualProviderId = manualProvider.id;

    const otherProvider = await prisma.shippingProvider.create({
      data: { name: 'Yalidine Express', code: 'YALIDINE', isActive: true }
    });
    _otherGlobalProviderId = otherProvider.id;

    const wilaya = await prisma.wilaya.upsert({
      where: { code: 16 },
      update: {},
      create: { nameAr: 'الجزائر', nameFr: 'Alger', nameEn: 'Algiers', code: 16 }
    });
    wilayaId = wilaya.id;

    // Warehouse & Inventory for Store A
    const wh = await prisma.warehouse.create({ data: { tenantId: authA.tenantId, storeId: authA.storeId, name: 'Main WH', code: 'MWH', isActive: true } });
    warehouseAId = wh.id;

    const prod = await prisma.product.create({
      data: { 
        tenantId: authA.tenantId, 
        storeId: authA.storeId, 
        name: 'Prod A', 
        slug: 'prod-a', 
        visibility: 'PUBLIC', 
        description: 'Desc',
        variants: { 
          create: { 
            tenantId: authA.tenantId, 
            sku: 'SKU-A', 
            price: 100, 
            costPrice: 40 
          } 
        } 
      },
      include: { variants: true }
    });
    productId = prod.id;
    variantId = prod.variants[0].id;

    tenantAId = authA.tenantId;
    storeAId = authA.storeId;
    tenantBId = authB.tenantId;
    storeBId = authB.storeId;

    await prisma.inventory.create({
      data: { 
        tenantId: authA.tenantId, 
        warehouseId: warehouseAId, 
        productVariantId: variantId, 
        physicalStock: 1000, 
        reservedStock: 0,
        availableStock: 1000,
        status: 'IN_STOCK'
      }
    });
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
    if (app) await app.close();
  });

  describe('Shipments Lifecycle (e2e)', () => {
    let testOrderId: string;
    let testShipmentId: string;

    beforeAll(async () => {
      const customer = await prisma.customer.create({
        data: {
          tenantId: authA.tenantId,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          phonePrimary: '+1234567890',
        }
      });

      const order = await prisma.order.create({
        data: {
          tenantId: authA.tenantId,
          storeId: authA.storeId,
          orderNumber: 'ORD-TEST-123',
          customerId: customer.id,
          subtotal: 100,
          tax: 0,
          discount: 0,
          total: 100,
          currency: 'DZD',
          status: 'PENDING',
          address: {
            create: {
              tenantId: authA.tenantId,
              customerName: 'John Doe',
              customerPhone: '+1234567890',
              customerPhoneRaw: '+1234567890',
              address: '123 Main St',
              wilayaId: wilayaId,
            }
          },
          items: {
            create: {
              product: { connect: { id: productId } },
              productVariant: { connect: { id: variantId } },
              sku: 'SKU-A',
              productName: 'Prod A',
              unitPrice: 100,
              quantity: 1,
              totalPrice: 100,
            }
          }
        }
      });
      testOrderId = order.id;
    });

    it('should reject unauthenticated requests (401)', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/shipments/order/${testOrderId}`)
        .expect(401);
    });

    it('should create a shipment for a valid order', async () => {
      const res = await reqA('post', `/api/v1/shipments/order/${testOrderId}`, {
        providerId: 'MOCK'
      });
      
      expect(res.status).toBe(201);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.orderId).toBe(testOrderId);
      expect(res.body.data.status).toBe('WAITING_PICKUP');
      testShipmentId = res.body.data.id;
    });

    it('should reject creating a shipment if one already exists for the order', async () => {
      const res = await reqA('post', `/api/v1/shipments/order/${testOrderId}`);
      expect(res.status).toBe(400);
    });

    it('should reject syncing a shipment from a different tenant (404)', async () => {
      const res = await reqB('post', `/api/v1/shipments/${testShipmentId}/sync`);
      expect(res.status).toBe(404);
    });

    it('should successfully sync shipment status', async () => {
      const res = await reqA('post', `/api/v1/shipments/${testShipmentId}/sync`);
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBeDefined();
    });
  });
});
