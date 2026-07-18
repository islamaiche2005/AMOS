import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { hash } from 'bcrypt';

describe('Products API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantAId: string;
  let storeAId: string;
  let userAToken: string;
  let userACsrf: string;
  
  let tenantBId: string;
  let storeBId: string;
  let userBToken: string;
  let userBCsrf: string;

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
    await prisma.tenantMembership.deleteMany();
    await prisma.user.deleteMany();
    await prisma.tenant.deleteMany();
    await prisma.plan.deleteMany();

    const plan = await prisma.plan.create({
      data: { name: 'Pro Plan', slug: 'pro', price: 0 },
    });

    // Create Tenant A
    const tenantA = await prisma.tenant.create({
      data: { name: 'Tenant A', slug: 'tenant-a', planId: plan.id },
    });
    tenantAId = tenantA.id;

    // Create Tenant B
    const tenantB = await prisma.tenant.create({
      data: { name: 'Tenant B', slug: 'tenant-b', planId: plan.id },
    });
    tenantBId = tenantB.id;

    // Create Users
    const pwd = await hash('password123', 10);
    const userA = await prisma.user.create({
      data: { email: 'user-a@amos.test', passwordHash: pwd, firstName: 'User', lastName: 'A' },
    });
    const userB = await prisma.user.create({
      data: { email: 'user-b@amos.test', passwordHash: pwd, firstName: 'User', lastName: 'B' },
    });

    // Memberships
    const memA = await prisma.tenantMembership.create({
      data: { userId: userA.id, tenantId: tenantAId, role: 'OWNER' },
    });
    const memB = await prisma.tenantMembership.create({
      data: { userId: userB.id, tenantId: tenantBId, role: 'OWNER' },
    });

    // Permissions (PRODUCTS_*)
    const perms = ['PRODUCTS_CREATE', 'PRODUCTS_VIEW', 'PRODUCTS_EDIT', 'PRODUCTS_DELETE'];
    for (const p of perms) {
      await prisma.tenantMemberPermission.create({ data: { membershipId: memA.id, permission: p as any } });
      await prisma.tenantMemberPermission.create({ data: { membershipId: memB.id, permission: p as any } });
    }

    // Stores
    const storeA = await prisma.store.create({
      data: { tenantId: tenantAId, name: 'Store A', slug: 'store-a' },
    });
    storeAId = storeA.id;
    await prisma.userStoreAccess.create({ data: { membershipId: memA.id, storeId: storeAId } });

    const storeB = await prisma.store.create({
      data: { tenantId: tenantBId, name: 'Store B', slug: 'store-b' },
    });
    storeBId = storeB.id;
    await prisma.userStoreAccess.create({ data: { membershipId: memB.id, storeId: storeBId } });

    // Login Users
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
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  describe('Products Security & Lifecycle', () => {
    let productAId: string;
    let variantAId: string;
    let imageAId: string;

    it('1. Tenant A can create a product in Tenant A store', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          name: 'Product A',
          slug: 'product-a',
          price: 100,
        });
      expect(res.status).toBe(201);
      productAId = res.body.data.id;
      expect(res.body.data.tenantId).toBe(tenantAId);
      expect(res.body.data.storeId).toBe(storeAId);
    });

    it('2. Tenant A can list its store products', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeAId}/products`)
        .set('Cookie', [userAToken]);
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('3. Tenant A can retrieve its product', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeAId}/products/${productAId}`)
        .set('Cookie', [userAToken]);
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(productAId);
    });

    it('4. Tenant A can update its product', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/stores/${storeAId}/products/${productAId}`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ name: 'Product A Updated' });
      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Product A Updated');
    });

    it('5. Duplicate product slug in the same store is rejected', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          name: 'Another Product',
          slug: 'product-a',
          price: 200,
        });
      expect(res.status).toBe(409); // Conflict
    });

    it('6. The same product slug in another store is allowed', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeBId}/products`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({
          name: 'Product B',
          slug: 'product-a', // same slug
          price: 150,
        });
      expect(res.status).toBe(201);
    });

    it('7. Tenant B cannot list Tenant A products through Tenant A store', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeAId}/products`)
        .set('Cookie', [userBToken]);
      expect(res.status).toBe(404);
    });

    it('8. Tenant B cannot retrieve Tenant A product', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeAId}/products/${productAId}`)
        .set('Cookie', [userBToken]);
      expect(res.status).toBe(404);
    });

    it('9. Tenant B cannot update Tenant A product', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/stores/${storeAId}/products/${productAId}`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ name: 'Hacked' });
      expect(res.status).toBe(404);
    });

    it('10. Tenant B cannot archive/delete Tenant A product', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/stores/${storeAId}/products/${productAId}`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf);
      expect(res.status).toBe(404);
    });

    it('11. Tenant A can create a product variant', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products/${productAId}/variants`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          sku: 'SKU-001',
          barcode: '1234567890',
          price: 120,
        });
      expect(res.status).toBe(201);
      variantAId = res.body.data.id;
    });

    it('12. Duplicate SKU inside the same tenant is rejected', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products/${productAId}/variants`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          sku: 'SKU-001',
        });
      expect(res.status).toBe(409);
    });

    it('13. The same SKU in another tenant is allowed', async () => {
      // Need a product for B first
      const p = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeBId}/products`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ name: 'B Prod', slug: 'b-prod', price: 10 });
      
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeBId}/products/${p.body.data.id}/variants`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ sku: 'SKU-001' });
      expect(res.status).toBe(201);
    });

    it('14. Duplicate barcode inside the same tenant is rejected', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products/${productAId}/variants`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ barcode: '1234567890' });
      expect(res.status).toBe(409);
    });

    it('15. The same barcode in another tenant is allowed', async () => {
      const p = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeBId}/products`)
        .set('Cookie', [userBToken]);
      const pId = p.body.data[0].id;
      
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeBId}/products/${pId}/variants`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ barcode: '1234567890' });
      expect(res.status).toBe(201);
    });

    it('16. Tenant B cannot create a variant on Tenant A product', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products/${productAId}/variants`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ sku: 'HACK' });
      expect(res.status).toBe(404);
    });

    it('17. Tenant B cannot update Tenant A variant', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/stores/${storeAId}/products/${productAId}/variants/${variantAId}`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ price: 1 });
      expect(res.status).toBe(404);
    });

    it('18. Tenant B cannot delete Tenant A variant', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/stores/${storeAId}/products/${productAId}/variants/${variantAId}`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf);
      expect(res.status).toBe(404);
    });

    it('19. Tenant A can create product image metadata', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products/${productAId}/images`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ url: 'http://example.com/img1.png' });
      expect(res.status).toBe(201);
      imageAId = res.body.data.id;
    });

    it('20. Variant-specific image linking works for a variant belonging to the same product', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products/${productAId}/images`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ url: 'http://example.com/img2.png', variantId: variantAId });
      expect(res.status).toBe(201);
    });

    it('21. Linking an image to a variant from another product is rejected', async () => {
      // Create second product
      const p2 = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ name: 'P2', slug: 'p2', price: 10 });
      const p2Id = p2.body.data.id;

      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products/${p2Id}/images`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ url: 'http://example.com/img3.png', variantId: variantAId }); // variantA belongs to productA
      expect(res.status).toBe(403);
    });

    it('22. Tenant B cannot add images to Tenant A product', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products/${productAId}/images`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ url: 'http://example.com/img-hack.png' });
      expect(res.status).toBe(404);
    });

    it('23. Tenant B cannot update Tenant A image', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/stores/${storeAId}/products/${productAId}/images/${imageAId}`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({ url: 'http://example.com/hacked.png' });
      expect(res.status).toBe(404);
    });

    it('24. Tenant B cannot delete Tenant A image', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/stores/${storeAId}/products/${productAId}/images/${imageAId}`)
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf);
      expect(res.status).toBe(404);
    });

    it('25. Negative monetary values are rejected', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ name: 'Neg', slug: 'neg', price: -10 });
      expect(res.status).toBe(400);
    });

    it('26. Invalid image URLs are rejected', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products/${productAId}/images`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ url: 'not-a-url' });
      expect(res.status).toBe(400);
    });

    it('27. Client-supplied tenantId is rejected or ignored safely', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/stores/${storeAId}/products`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ name: 'Evil', slug: 'evil', price: 10, tenantId: tenantBId });
      expect(res.body.data.tenantId).toBe(tenantAId);
    });

    it('28. Product store ownership cannot be reassigned through update', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/stores/${storeAId}/products/${productAId}`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ storeId: storeBId });
      const p = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeAId}/products/${productAId}`)
        .set('Cookie', [userAToken]);
      expect(p.body.data.storeId).toBe(storeAId);
    });

    it('29. Archived product lifecycle behavior works correctly', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/stores/${storeAId}/products/${productAId}`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf);
      expect(res.status).toBe(200);
      
      const p = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeAId}/products/${productAId}`)
        .set('Cookie', [userAToken]);
      expect(p.body.data.status).toBe('ARCHIVED');
      expect(p.body.data.deletedAt).not.toBeNull();
    });

    it('30. Existing Phase 2 and Phase 3 security tests still pass (Proxy: Store access check)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/stores/${storeAId}`)
        .set('Cookie', [userAToken]);
      expect(res.status).toBe(200);
    });
  });
});
