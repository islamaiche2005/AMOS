import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { hash } from 'bcrypt';

describe('Product Variants API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantAId: string;
  let tenantBId: string;
  let userAToken: string;
  let userACsrf: string;
  let userBToken: string;
  let userBCsrf: string;
  let storeAId: string;
  let productAId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    
    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });

    const cookieParser = require('cookie-parser');
    app.use(cookieParser());
    
    const { TransformInterceptor } = require('../src/common/interceptors/transform.interceptor');
    const { HttpExceptionFilter } = require('../src/common/filters/http-exception.filter');
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    
    // Cleanup
    await prisma.inventory.deleteMany();
    await prisma.productVariant.deleteMany();
    await prisma.product.deleteMany();
    await prisma.warehouse.deleteMany();
    await prisma.store.deleteMany();
    await prisma.tenantMembership.deleteMany();
    await prisma.user.deleteMany();
    await prisma.media.deleteMany();
    await prisma.tenant.deleteMany();
    await prisma.plan.deleteMany();

    const plan = await prisma.plan.create({
      data: { name: 'Pro Plan', slug: 'pro', price: 0 },
    });

    const tenantA = await prisma.tenant.create({
      data: { name: 'Tenant A', slug: 'tenant-a', planId: plan.id },
    });
    tenantAId = tenantA.id;

    const tenantB = await prisma.tenant.create({
      data: { name: 'Tenant B', slug: 'tenant-b', planId: plan.id },
    });
    tenantBId = tenantB.id;

    const pwd = await hash('password123', 10);
    const userA = await prisma.user.create({
      data: { email: 'user-a@amos.test', passwordHash: pwd, firstName: 'User', lastName: 'A' },
    });
    const userB = await prisma.user.create({
      data: { email: 'user-b@amos.test', passwordHash: pwd, firstName: 'User', lastName: 'B' },
    });

    const memA = await prisma.tenantMembership.create({ data: { userId: userA.id, tenantId: tenantAId } });
    const memB = await prisma.tenantMembership.create({ data: { userId: userB.id, tenantId: tenantBId } });

    const storeA = await prisma.store.create({
      data: { tenantId: tenantAId, name: 'Store A', slug: 'store-a' },
    });
    storeAId = storeA.id;
    await prisma.userStoreAccess.create({ data: { membershipId: memA.id, storeId: storeAId } });

    const storeB = await prisma.store.create({
      data: { tenantId: tenantBId, name: 'Store B', slug: 'store-b' },
    });
    await prisma.userStoreAccess.create({ data: { membershipId: memB.id, storeId: storeB.id } });

    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'user-a@amos.test', password: 'password123', tenantId: tenantAId });
    userAToken = loginA.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0];
    const csrfA = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userACsrf = csrfA.body.data.csrfToken;

    const loginB = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'user-b@amos.test', password: 'password123', tenantId: tenantBId });
    userBToken = loginB.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0];
    const csrfB = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userBCsrf = csrfB.body.data.csrfToken;

    const productRes = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Cookie', [userAToken])
      .set('x-csrf-token', userACsrf)
      .send({ name: 'Variant Product', slug: 'variant-product', price: 100 });
    productAId = productRes.body.data.id;
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
    if (app) await app.close();
  });

  describe('Product Variants API', () => {
    let variantId: string;

    it('1. should create a product variant', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/products/${productAId}/variants`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          name: 'Red Large',
          sku: 'RED-L-01',
          barcode: '123456789',
          color: 'Red',
          size: 'L',
          priceOverride: 110,
          stockQuantity: 50,
          reservedQuantity: 5,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Red Large');
      expect(res.body.data.stockQuantity).toBe(50);
      expect(res.body.data.reservedQuantity).toBe(5);
      variantId = res.body.data.id;

      // Verify DB Inventory was created transparently
      const inv = await prisma.inventory.findFirst({ where: { productVariantId: variantId } });
      expect(inv).not.toBeNull();
      expect(inv?.physicalStock).toBe(50);
      expect(inv?.reservedStock).toBe(5);
    });

    it('2. should reject negative stock', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/products/${productAId}/variants`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          sku: 'RED-L-02',
          stockQuantity: -10,
          reservedQuantity: 0,
        });

      expect(res.status).toBe(400);
    });

    it('3. should reject reserved exceeding physical stock', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/products/${productAId}/variants`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          sku: 'RED-L-03',
          stockQuantity: 10,
          reservedQuantity: 15,
        });

      expect(res.status).toBe(400);
    });

    it('4. should reject duplicate SKU in same tenant', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/products/${productAId}/variants`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          sku: 'RED-L-01', // duplicate
          stockQuantity: 10,
          reservedQuantity: 0,
        });

      expect(res.status).toBe(409);
    });

    it('5. should reject duplicate barcode in same tenant', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/products/${productAId}/variants`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          sku: 'RED-L-04',
          barcode: '123456789', // duplicate
          stockQuantity: 10,
          reservedQuantity: 0,
        });

      expect(res.status).toBe(409);
    });

    it('6. should allow same SKU/barcode in different tenant', async () => {
      const pB = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ name: 'B Prod', slug: 'b-prod', price: 10 });
      
      const res = await request(app.getHttpServer())
        .post(`/api/v1/products/${pB.body.data.id}/variants`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({
          sku: 'RED-L-01',
          barcode: '123456789',
          stockQuantity: 5,
          reservedQuantity: 0,
        });

      expect(res.status).toBe(201);
    });

    it('7. should list variants with mapped stock', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/products/${productAId}/variants`)
        .set('Cookie', [userAToken]);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0].stockQuantity).toBe(50);
    });

    it('8. should update variant and inventory', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/products/${productAId}/variants/${variantId}`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          stockQuantity: 60,
          reservedQuantity: 10,
          priceOverride: 120,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.stockQuantity).toBe(60);
      expect(res.body.data.reservedQuantity).toBe(10);
      expect(res.body.data.priceOverride).toBe('120'); // Decimals serialize to string by default or depending on interceptor
    });

    it('9. should reject update with reserved exceeding physical stock', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/products/${productAId}/variants/${variantId}`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          reservedQuantity: 100, // exceeds current 60
        });

      expect(res.status).toBe(400);
    });

    it('10. should prevent Tenant B from modifying Tenant A variant', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/products/${productAId}/variants/${variantId}`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ stockQuantity: 999 });

      expect(res.status).toBe(404);
    });

    it('11. should delete a variant', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/products/${productAId}/variants/${variantId}`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf);

      expect(res.status).toBe(200);

      const inv = await prisma.inventory.findFirst({ where: { productVariantId: variantId } });
      expect(inv).toBeNull(); // cascaded
    });
  });
});
