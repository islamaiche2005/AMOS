import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, VersioningType, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { TenantRole } from '@amos/shared';
import * as bcrypt from 'bcrypt';

describe('Stores API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  // We will need these scoped variables to persist state between tests
  let superAdminToken: string;
  let tenantAOwnerToken: string;
  let tenantAUserToken: string;
  let tenantBOwnerToken: string;
  let csrfTokenA: string;
  let csrfTokenB: string;

  let tenantA: any;
  let tenantB: any;
  let storeA: any;
  let storeB: any;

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
    
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );

    const cookieParser = require('cookie-parser');
    app.use(cookieParser());

    await app.init();

    prisma = app.get(PrismaService);

    // Clean up test state from previous runs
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
    await prisma.store.deleteMany();

    // Setup Test Data
    const passwordHash = await bcrypt.hash('password', 10);
    
    // Create Plan
    const plan = await prisma.plan.upsert({
      where: { slug: 'test-plan' },
      update: {},
      create: { name: 'Test Plan', slug: 'test-plan', price: 0 },
    });

    // Create SuperAdmin
    const admin = await prisma.user.upsert({
      where: { email: 'admin@amos-test.dz' },
      update: {},
      create: { email: 'admin@amos-test.dz', passwordHash, firstName: 'A', lastName: 'A', isSuperAdmin: true },
    });

    // Create Tenant A
    tenantA = await prisma.tenant.upsert({
      where: { slug: 'tenant-a' },
      update: {},
      create: { name: 'Tenant A', slug: 'tenant-a', planId: plan.id },
    });

    // Create Tenant B
    tenantB = await prisma.tenant.upsert({
      where: { slug: 'tenant-b' },
      update: {},
      create: { name: 'Tenant B', slug: 'tenant-b', planId: plan.id },
    });

    // Create Owner A
    const ownerA = await prisma.user.upsert({
      where: { email: 'ownerA@amos-test.dz' },
      update: {},
      create: { 
        email: 'ownerA@amos-test.dz', passwordHash, firstName: 'OA', lastName: 'OA',
        memberships: { create: { tenantId: tenantA.id, role: TenantRole.OWNER } }
      },
    });

    // Create User A
    const userA = await prisma.user.upsert({
      where: { email: 'userA@amos-test.dz' },
      update: {},
      create: { 
        email: 'userA@amos-test.dz', passwordHash, firstName: 'UA', lastName: 'UA',
        memberships: { create: { tenantId: tenantA.id, role: TenantRole.MANAGER } }
      },
    });
    // Add permission for User A to MANAGE and VIEW stores
    const membershipA = await prisma.tenantMembership.findFirst({ where: { userId: userA.id } });
    await prisma.tenantMemberPermission.upsert({
      where: { membershipId_permission: { membershipId: membershipA.id, permission: 'STORES_MANAGE' } },
      update: {},
      create: { membershipId: membershipA.id, permission: 'STORES_MANAGE' },
    });

    // Create Owner B
    const ownerB = await prisma.user.upsert({
      where: { email: 'ownerB@amos-test.dz' },
      update: {},
      create: { 
        email: 'ownerB@amos-test.dz', passwordHash, firstName: 'OB', lastName: 'OB',
        memberships: { create: { tenantId: tenantB.id, role: TenantRole.OWNER } }
      },
    });

    // Login Owner A
    let res = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'ownerA@amos-test.dz', password: 'password', tenantId: tenantA.id });
    tenantAOwnerToken = res.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0].split('=')[1];
    
    // CSRF for Owner A
    res = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    csrfTokenA = res.body.csrfToken;

    // Login User A
    res = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'userA@amos-test.dz', password: 'password', tenantId: tenantA.id });
    tenantAUserToken = res.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0].split('=')[1];

    // Login Owner B
    res = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'ownerB@amos-test.dz', password: 'password', tenantId: tenantB.id });
    tenantBOwnerToken = res.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0].split('=')[1];
    
    // CSRF for Owner B
    res = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    csrfTokenB = res.body.csrfToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Multi-Tenant Store Management', () => {
    
    it('1. Unauthenticated access is rejected', () => {
      return request(app.getHttpServer())
        .post('/api/v1/stores')
        .send({ name: 'Hax Store', slug: 'hax-store' })
        .expect(401); // AuthGuard runs before CsrfGuard now
    });

    it('2. CSRF protection still behaves correctly for state-changing protected routes', () => {
      return request(app.getHttpServer())
        .post('/api/v1/stores')
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`]) // Miss CSRF
        .send({ name: 'Hax Store', slug: 'hax-store' })
        .expect(403);
    });

    it('3. Authorized tenant user can create a store', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/stores')
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`])
        .set('x-csrf-token', csrfTokenA)
        .send({ name: 'Tenant A Store', slug: 'tenant-a-store', description: 'Store 1' })
        .expect(201);
      
      expect(res.body.slug).toBe('tenant-a-store');
      storeA = res.body;
    });

    it('4. User can retrieve an accessible store', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/stores/${storeA.id}`)
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`])
        .expect(200)
        .expect(res => {
          expect(res.body.name).toBe('Tenant A Store');
        });
    });

    it('5. User can update an accessible store', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/stores/${storeA.id}`)
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`])
        .set('x-csrf-token', csrfTokenA)
        .send({ description: 'Updated desc' })
        .expect(200);

      return request(app.getHttpServer())
        .get(`/api/v1/stores/${storeA.id}`)
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`])
        .expect(200)
        .expect(res => {
          expect(res.body.description).toBe('Updated desc');
        });
    });

    it('6. Protected tenant/store ownership fields cannot be changed through update DTOs', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/stores/${storeA.id}`)
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`])
        .set('x-csrf-token', csrfTokenA)
        .send({ tenantId: tenantB.id, slug: 'hacked-slug' }) // Trying to change tenant ownership and slug
        .expect(400); // forbidNonWhitelisted blocks this

      // Verify it did not change
      const store = await prisma.store.findUnique({ where: { id: storeA.id } });
      expect(store.tenantId).toBe(tenantA.id);
      expect(store.slug).toBe('tenant-a-store');
    });

    it('7. Tenant B creates a store (Duplicate slug should be ALLOWED for different tenants)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/stores')
        .set('Cookie', [`amos-access-token=${tenantBOwnerToken}`])
        .set('x-csrf-token', csrfTokenB)
        .send({ name: 'Tenant B Store', slug: 'tenant-a-store' }) // SAME SLUG AS STORE A
        .expect(201);
      
      expect(res.body.slug).toBe('tenant-a-store');
      storeB = res.body;
    });

    it('8. Tenant A cannot list Tenant B stores', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/stores')
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`])
        .expect(200);
      
      expect(res.body.items.length).toBe(1);
      expect(res.body.items[0].id).toBe(storeA.id);
    });

    it('9. Tenant A cannot retrieve Tenant B store', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/stores/${storeB.id}`)
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`])
        .expect(404); // Should be 404 per StoreAccessGuard logic on cross-tenant
    });

    it('10. Tenant A cannot update Tenant B store', () => {
      return request(app.getHttpServer())
        .patch(`/api/v1/stores/${storeB.id}`)
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`])
        .set('x-csrf-token', csrfTokenA)
        .send({ name: 'Hacked name' })
        .expect(404);
    });

    it('11. Tenant A cannot update Tenant B settings', () => {
      return request(app.getHttpServer())
        .patch(`/api/v1/stores/${storeB.id}/settings`)
        .set('Cookie', [`amos-access-token=${tenantAOwnerToken}`])
        .set('x-csrf-token', csrfTokenA)
        .send({ general: { locale: 'fr' } })
        .expect(404);
    });

    it('12. User with no access cannot list store', async () => {
      // User A (MANAGER) does NOT have UserStoreAccess to Store A yet because Owner created it.
      // Owner must grant access, but we didn't grant access in this test.
      const res = await request(app.getHttpServer())
        .get('/api/v1/stores')
        .set('Cookie', [`amos-access-token=${tenantAUserToken}`])
        .expect(200);
      
      expect(res.body.items.length).toBe(0); // Manager sees 0 stores
    });
  });
});
