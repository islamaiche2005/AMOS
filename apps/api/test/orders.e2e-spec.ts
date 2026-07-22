import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, HttpStatus, VersioningType } from '@nestjs/common';
const request = require('supertest');
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcrypt';
import { OrderStatus } from '@prisma/client';

describe('Orders API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let tenantAId: string;
  let userACsrf: string;
  let userAToken: string;

  let tenantBId: string;
  let userBCsrf: string;
  let userBToken: string;
  let storeAId: string;
  let productAId: string;
  let variantAId: string;
  let inventoryAId: string;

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

    // Clean up
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.inventory.deleteMany();
    await prisma.productVariant.deleteMany();
    await prisma.product.deleteMany();
    await prisma.warehouse.deleteMany();
    await prisma.store.deleteMany();
    await prisma.tenantMembership.deleteMany();
    await prisma.user.deleteMany();
    await prisma.tenant.deleteMany();
    await prisma.plan.deleteMany();

    const plan = await prisma.plan.create({
      data: { name: 'Pro Plan', slug: 'pro-orders', price: 0 },
    });

    const pwd = await hash('password123', 10);

    // Create Tenant A and User A
    const userA = await prisma.user.create({
      data: { email: 'userA_orders@example.com', passwordHash: pwd, firstName: 'A', lastName: 'A' },
    });
    const tenantA = await prisma.tenant.create({
      data: {
        name: 'Tenant A',
        slug: 'tenant-a-orders',
        planId: plan.id,
      },
    });
    const memA = await prisma.tenantMembership.create({ data: { userId: userA.id, tenantId: tenantA.id } });
    tenantAId = tenantA.id;

    // Create Tenant B
    const userB = await prisma.user.create({
      data: { email: 'userB_orders@example.com', passwordHash: pwd, firstName: 'B', lastName: 'B' },
    });
    const tenantB = await prisma.tenant.create({
      data: {
        name: 'Tenant B',
        slug: 'tenant-b-orders',
        planId: plan.id,
      },
    });
    const memB = await prisma.tenantMembership.create({ data: { userId: userB.id, tenantId: tenantB.id } });
    tenantBId = tenantB.id;

    // Create Store A
    const storeA = await prisma.store.create({
      data: { name: 'Store A', slug: 'store-a', tenantId: tenantAId },
    });
    storeAId = storeA.id;

    // Create Warehouse A
    const warehouseA = await prisma.warehouse.create({
      data: { tenantId: tenantAId, name: 'Warehouse A', code: 'W-A' },
    });

    // Create Product and Variant A
    const productA = await prisma.product.create({
      data: { tenantId: tenantAId, storeId: storeAId, name: 'Product A', slug: 'product-a', visibility: 'PUBLIC' },
    });
    productAId = productA.id;

    const variantA = await prisma.productVariant.create({
      data: {
        tenantId: tenantAId,
        productId: productAId,
        price: 100,
        sku: 'SKU-A',
        inventory: {
          create: {
            tenantId: tenantAId,
            warehouseId: warehouseA.id,
            physicalStock: 10,
            availableStock: 10,
            reservedStock: 0,
            status: 'IN_STOCK',
          },
        },
      },
      include: { inventory: true },
    });
    variantAId = variantA.id;
    inventoryAId = variantA.inventory[0].id;

    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'userA_orders@example.com', password: 'password123', tenantId: tenantAId });
    if (!loginA.headers['set-cookie']) {
      console.log('LOGIN ERROR:', loginA.status, loginA.body);
    }
    userAToken = loginA.headers['set-cookie'].find((c: string) => c.startsWith('amos-access-token')).split(';')[0];
    const csrfA = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userACsrf = csrfA.body.data.csrfToken;

    const loginB = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'userB_orders@example.com', password: 'password123', tenantId: tenantBId });
    userBToken = loginB.headers['set-cookie'].find((c: string) => c.startsWith('amos-access-token')).split(';')[0];
    const csrfB = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userBCsrf = csrfB.body.data.csrfToken;
  });

  afterAll(async () => {
    const server = app.getHttpServer();
    if (server && typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    await prisma.$disconnect();
    await app.close();
  });

  describe('Orders Engine', () => {
    let orderId: string;

    it('should reject order with zero quantity', () => {
      return request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          storeId: storeAId,
          items: [
            { productId: productAId, productVariantId: variantAId, quantity: 0 }
          ],
        })
        .expect(HttpStatus.BAD_REQUEST);
    });

    it('should reject order with unavailable inventory', () => {
      return request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          storeId: storeAId,
          items: [
            { productId: productAId, productVariantId: variantAId, quantity: 20 }
          ],
        })
        .expect(HttpStatus.BAD_REQUEST)
        .expect((res) => {
          expect(res.body.message).toContain('Unavailable inventory');
        });
    });

    it('should reject order for product from another tenant', () => {
      return request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .send({
          storeId: storeAId,
          items: [
            { productId: productAId, productVariantId: variantAId, quantity: 1 }
          ],
        })
        .expect(HttpStatus.NOT_FOUND);
    });

    it('should create an order and reserve inventory', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({
          storeId: storeAId,
          items: [
            { productId: productAId, productVariantId: variantAId, quantity: 2 }
          ],
        })
        .expect(HttpStatus.CREATED);

      orderId = res.body.data.id;
      expect(res.body.data.status).toBe(OrderStatus.PENDING);
      expect(Number(res.body.data.subtotal)).toBe(200); // 2 * 100
      expect(Number(res.body.data.total)).toBe(200); // 200 + 0 - 0

      // Check inventory reservation
      const inventory = await prisma.inventory.findUnique({ where: { id: inventoryAId } });
      expect(inventory?.physicalStock).toBe(10);
      expect(inventory?.reservedStock).toBe(2);
      expect(inventory?.availableStock).toBe(8);
    });

    it('should list orders with tenant isolation', async () => {
      const resA = await request(app.getHttpServer())
        .get('/api/v1/orders')
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .expect(HttpStatus.OK);
      expect(resA.body.data.items.length).toBe(1);

      const resB = await request(app.getHttpServer())
        .get('/api/v1/orders')
        .set('Cookie', [userBToken])
        .set('x-csrf-token', userBCsrf)
        .expect(HttpStatus.OK);
      expect(resB.body.data.items.length).toBe(0);
    });

    it('should get order details', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/orders/${orderId}`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .expect(HttpStatus.OK)
        .expect((res) => {
          expect(res.body.data.id).toBe(orderId);
          expect(res.body.data.items.length).toBe(1);
        });
    });

    it('should update status to CONFIRMED without releasing inventory', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/orders/${orderId}/status`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ status: OrderStatus.CONFIRMED })
        .expect(HttpStatus.OK);

      const inventory = await prisma.inventory.findUnique({ where: { id: inventoryAId } });
      expect(inventory?.reservedStock).toBe(2);
    });

    it('should release inventory when cancelled', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/orders/${orderId}/status`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ status: OrderStatus.CANCELLED })
        .expect(HttpStatus.OK);

      const inventory = await prisma.inventory.findUnique({ where: { id: inventoryAId } });
      expect(inventory?.physicalStock).toBe(10);
      expect(inventory?.reservedStock).toBe(0);
      expect(inventory?.availableStock).toBe(10);
    });

    it('should reject state change if already cancelled', () => {
      return request(app.getHttpServer())
        .patch(`/api/v1/orders/${orderId}/status`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ status: OrderStatus.SHIPPED })
        .expect(HttpStatus.BAD_REQUEST);
    });
  });
});
