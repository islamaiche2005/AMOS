import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { hash } from 'bcrypt';
import { StockMovementType } from '@amos/shared';

describe('Inventory API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let tenantAId: string;
  let storeAId: string;
  let userAToken: string;
  let userACsrf: string;
  let warehouseAId: string;
  let productAId: string;
  let variantAId: string;
  let membershipAId: string;

  let tenantBId: string;
  let storeBId: string;
  let userBToken: string;
  let userBCsrf: string;
  let warehouseBId: string;
  let variantBId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    
    // Exact same setup as products e2e
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.setGlobalPrefix('api');
    
    const cookieParser = require('cookie-parser');
    app.use(cookieParser());
    
    const { TransformInterceptor } = require('../src/common/interceptors/transform.interceptor');
    const { HttpExceptionFilter } = require('../src/common/filters/http-exception.filter');
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());

    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));

    prisma = app.get(PrismaService);
    await app.init();
    await setupData();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  async function setupData() {
    // Clear everything
    await prisma.shipmentStatusHistory.deleteMany();
    await prisma.shipment.deleteMany();
    await prisma.shippingRate.deleteMany();
    await prisma.storeShippingProvider.deleteMany();
    await prisma.shippingProvider.deleteMany({ where: { code: { not: 'MANUAL' } } });
    await prisma.orderStatusHistory.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.stockMovement.deleteMany();
    await prisma.inventoryLevel.deleteMany();
    await prisma.warehouse.deleteMany();
    await prisma.productVariant.deleteMany();
    await prisma.product.deleteMany();
    await prisma.store.deleteMany();
    await prisma.user.deleteMany();
    await prisma.tenant.deleteMany();
    await prisma.plan.deleteMany();

    const plan = await prisma.plan.create({
      data: { name: 'Pro Plan', slug: 'pro', price: 0 },
    });

    const hashedPw = await hash('TestPassword123!', 10);

    // Setup Tenant A
    const tenantA = await prisma.tenant.create({
      data: { name: 'Tenant A', slug: 'tenant-a', planId: plan.id }
    });
    tenantAId = tenantA.id;

    const storeA = await prisma.store.create({
      data: { name: 'Store A', slug: 'store-a', tenantId: tenantAId }
    });
    storeAId = storeA.id;

    const userA = await prisma.user.create({
      data: { email: 'inv-usera@example.com', passwordHash: hashedPw, firstName: 'A', lastName: 'A',
        memberships: { 
          create: { 
            tenantId: tenantAId, 
            role: 'OWNER',
            storeAccess: { create: { storeId: storeAId } }
          } 
        }
      },
      include: { memberships: true }
    });
    membershipAId = userA.memberships[0].id;

    // Login User A
    const loginResA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'inv-usera@example.com', password: 'TestPassword123!', tenantId: tenantAId });

    userAToken = loginResA.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0];
    
    const csrfA = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userACsrf = csrfA.body.data.csrfToken;

    // Setup Tenant B
    const tenantB = await prisma.tenant.create({
      data: { name: 'Tenant B', slug: 'tenant-b', planId: plan.id }
    });
    tenantBId = tenantB.id;

    const storeB = await prisma.store.create({
      data: { name: 'Store B', slug: 'store-b', tenantId: tenantBId }
    });
    storeBId = storeB.id;

    const userB = await prisma.user.create({
      data: { email: 'inv-userb@example.com', passwordHash: hashedPw, firstName: 'B', lastName: 'B',
        memberships: { 
          create: { 
            tenantId: tenantBId, 
            role: 'OWNER',
            storeAccess: { create: { storeId: storeBId } }
          } 
        }
      }
    });

    const loginResB = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'inv-userb@example.com', password: 'TestPassword123!', tenantId: tenantBId });

    userBToken = loginResB.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0];
    
    const csrfB = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userBCsrf = csrfB.body.data.csrfToken;

    // Setup products for Tenant A
    const prodA = await prisma.product.create({
      data: {
        tenantId: tenantAId, storeId: storeAId, name: 'Prod A', slug: 'prod-a', status: 'DRAFT', price: 100,
        variants: {
          create: { tenantId: tenantAId, sku: 'SKU-A1', barcode: 'BAR-A1', price: 100 }
        }
      },
      include: { variants: true }
    });
    productAId = prodA.id;
    variantAId = prodA.variants[0].id;

    // Setup products for Tenant B
    const prodB = await prisma.product.create({
      data: {
        tenantId: tenantBId, storeId: storeBId, name: 'Prod B', slug: 'prod-b', status: 'DRAFT', price: 100,
        variants: {
          create: { tenantId: tenantBId, sku: 'SKU-B1', barcode: 'BAR-B1', price: 100 }
        }
      },
      include: { variants: true }
    });
    variantBId = prodB.variants[0].id;
  }

  // Helper for requests
  const req = (method: 'get' | 'post' | 'patch', url: string, token: string, csrf: string, data?: any) => {
    let r = request(app.getHttpServer())[method](url)
      .set('x-csrf-token', csrf)
      .set('Cookie', [token, `csrf-token=${csrf}`]);
    if (data) r = r.send(data);
    return r;
  };

  describe('Warehouses', () => {
    it('1. should create a warehouse successfully (Tenant A)', async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/warehouses`, userAToken, userACsrf, {
        name: 'Main Warehouse',
        code: 'WH-01'
      }).expect(201);
      
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.tenantId).toBe(tenantAId);
      expect(res.body.data.storeId).toBe(storeAId);
      warehouseAId = res.body.data.id;
    });

    it('2. should reject duplicate warehouse code in same store', async () => {
      await req('post', `/api/v1/stores/${storeAId}/warehouses`, userAToken, userACsrf, {
        name: 'Another Warehouse',
        code: 'WH-01'
      }).expect(409);
    });

    it('3. should allow same warehouse code in different store', async () => {
      const res = await req('post', `/api/v1/stores/${storeBId}/warehouses`, userBToken, userBCsrf, {
        name: 'Main B',
        code: 'WH-01'
      }).expect(201);
      warehouseBId = res.body.id;
    });

    it('4. should prevent User B from reading Store A warehouses', async () => {
      // StoreAccessGuard intentionally returns 404 for cross-tenant to avoid exposing store existence
      await req('get', `/api/v1/stores/${storeAId}/warehouses`, userBToken, userBCsrf).expect(404);
    });
  });

  describe('Inventory Receiving', () => {
    it('5. should receive stock for variant A in warehouse A', async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/warehouses/${warehouseAId}/inventory/${variantAId}/receive`, userAToken, userACsrf, {
        quantity: 100,
        reason: 'Initial load'
      }).expect(201);
      
      expect(res.body.data.inventoryLevel.quantityOnHand).toBe(100);
      expect(res.body.data.movement.type).toBe('RECEIPT');
    });

    it('6. should reject receiving stock <= 0', async () => {
      await req('post', `/api/v1/stores/${storeAId}/warehouses/${warehouseAId}/inventory/${variantAId}/receive`, userAToken, userACsrf, {
        quantity: 0,
        reason: 'Zero'
      }).expect(400);
    });

    it('7. should prevent Tenant A from receiving stock into Tenant B warehouse', async () => {
      await req('post', `/api/v1/stores/${storeBId}/warehouses/${warehouseBId}/inventory/${variantBId}/receive`, userAToken, userACsrf, {
        quantity: 10,
        reason: 'Stealing'
      }).expect(404);
    });
    
    it('8. should prevent receiving into Tenant A warehouse but with Tenant B variant', async () => {
      await req('post', `/api/v1/stores/${storeAId}/warehouses/${warehouseAId}/inventory/${variantBId}/receive`, userAToken, userACsrf, {
        quantity: 10,
        reason: 'Cross tenant variant'
      }).expect(404);
    });
  });

  describe('Inventory Adjustment', () => {
    it('9. should adjust out stock', async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/warehouses/${warehouseAId}/inventory/${variantAId}/adjust`, userAToken, userACsrf, {
        type: 'ADJUSTMENT_OUT',
        quantity: 20,
        reason: 'Damaged'
      }).expect(201);
      expect(res.body.data.inventoryLevel.quantityOnHand).toBe(80);
      expect(res.body.data.movement.quantityAfter).toBe(80);
      expect(res.body.data.movement.quantityBefore).toBe(100);
      expect(res.body.data.movement.type).toBe('ADJUSTMENT_OUT');
    });

    it('10. should fail to adjust out stock below zero', async () => {
      await req('post', `/api/v1/stores/${storeAId}/warehouses/${warehouseAId}/inventory/${variantAId}/adjust`, userAToken, userACsrf, {
        type: 'ADJUSTMENT_OUT',
        quantity: 100,
        reason: 'Too much'
      }).expect(400); // Bad Request because of constraints or logic validation
    });

    it('11. should fetch movements accurately', async () => {
      const res = await req('get', `/api/v1/stores/${storeAId}/warehouses/${warehouseAId}/movements`, userAToken, userACsrf).expect(200);
      expect(res.body.data.length).toBe(2);
      expect(res.body.data[0].type).toBe('ADJUSTMENT_OUT'); // Ordered by desc
      expect(res.body.data[1].type).toBe('RECEIPT');
    });
  });

  describe('Barcode Lookup', () => {
    it('12. should lookup by barcode and return inventory summary', async () => {
      const res = await req('get', `/api/v1/stores/${storeAId}/catalog/barcode/BAR-A1`, userAToken, userACsrf).expect(200);
      expect(res.body.data.id).toBe(variantAId);
      expect(res.body.data.inventoryLevels).toBeDefined();
      expect(res.body.data.inventoryLevels[0].quantityOnHand).toBe(80);
    });

    it('13. should return 404 for wrong store barcode', async () => {
      await req('get', `/api/v1/stores/${storeAId}/catalog/barcode/BAR-B1`, userAToken, userACsrf).expect(404);
    });
  });
});
