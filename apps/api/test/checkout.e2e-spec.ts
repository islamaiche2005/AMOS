import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, HttpStatus, VersioningType } from '@nestjs/common';
const request = require('supertest');
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcrypt';
import { REDIS_CLIENT } from '../src/common/redis/redis.module';
import Redis from 'ioredis';
import * as crypto from 'crypto';

describe('Checkout API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let redisClient: Redis;
  
  let tenantId: string;
  let csrfToken: string;
  let authToken: string;
  
  let storeId: string;
  let productVariantId: string;
  let productId: string;
  let wilayaId: string;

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
    jwtService = app.get<JwtService>(JwtService);
    redisClient = app.get<Redis>(REDIS_CLIENT);

    // Clean up
    await prisma.orderItem.deleteMany();
    await prisma.orderAddress.deleteMany();
    await prisma.order.deleteMany();
    await prisma.inventory.deleteMany();
    await prisma.productVariant.deleteMany();
    await prisma.product.deleteMany();
    await prisma.store.deleteMany();
    await prisma.warehouse.deleteMany();
    await prisma.wilaya.deleteMany();
    await prisma.tenantMembership.deleteMany();
    await prisma.user.deleteMany();
    await prisma.tenant.deleteMany();
    await prisma.plan.deleteMany();

    // Create test data
    const plan = await prisma.plan.create({
      data: { name: 'Checkout Plan', slug: 'checkout-plan', price: 0 },
    });

    const tenant = await prisma.tenant.create({
      data: { name: 'Checkout Tenant', slug: 'checkout-tenant', planId: plan.id },
    });
    tenantId = tenant.id;

    const user = await prisma.user.create({
      data: {
        email: 'checkout@example.com',
        passwordHash: await hash('password123', 10),
        firstName: 'Checkout',
        lastName: 'User',
      },
    });

    await prisma.tenantMembership.create({
      data: {
        userId: user.id,
        tenantId: tenant.id,
      },
    });

    // Authenticate
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'checkout@example.com', password: 'password123', tenantId });
      
    authToken = loginRes.headers['set-cookie'].find((c: string) => c.startsWith('amos-access-token')).split(';')[0];
    
    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    csrfToken = csrfRes.body.data.csrfToken;

    const store = await prisma.store.create({
      data: { tenantId, name: 'Checkout Store', slug: 'checkout-store' },
    });
    storeId = store.id;

    const wilaya = await prisma.wilaya.create({
      data: { code: 16, nameAr: 'الجزائر', nameFr: 'Alger', nameEn: 'Algiers' },
    });
    wilayaId = wilaya.id;

    const product = await prisma.product.create({
      data: { tenantId, storeId, name: 'Checkout Product', slug: 'checkout-product' },
    });
    productId = product.id;

    const variant = await prisma.productVariant.create({
      data: {
        tenantId,
        productId: product.id,
        sku: 'CHK-001',
        price: 100,
      },
    });
    productVariantId = variant.id;

    const warehouse = await prisma.warehouse.create({
      data: { tenantId, name: 'Main', code: 'W-01' },
    });

    await prisma.inventory.create({
      data: {
        tenantId,
        warehouseId: warehouse.id,
        productVariantId: variant.id,
        availableStock: 50,
        reservedStock: 0,
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  describe('POST /api/v1/checkout', () => {
    it('should reject checkout without idempotency key', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/checkout')
        .set('Cookie', [authToken])
        .set('x-csrf-token', csrfToken)
        .set('x-tenant-id', tenantId)
        .send({
          storeId,
          items: [{ productId, productVariantId, quantity: 1 }],
        });

      expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    });

    it('should successfully place an order and save address', async () => {
      const idempotencyKey = crypto.randomUUID();
      const payload = {
        storeId,
        customerName: 'John Doe',
        customerPhone: '0555001122',
        address: '123 Main St',
        wilayaId,
        items: [{ productId, productVariantId, quantity: 2 }],
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/checkout')
        .set('Cookie', [authToken])
        .set('x-csrf-token', csrfToken)
        .set('x-tenant-id', tenantId)
        .set('idempotency-key', idempotencyKey)
        .send(payload);

      expect(response.status).toBe(HttpStatus.CREATED);
      expect(response.body.data.subtotal).toBe('200');

      // Verify DB
      const order = await prisma.order.findUnique({
        where: { id: response.body.data.id },
        include: { address: true, items: true },
      });

      expect(order).toBeDefined();
      expect(order?.address).toBeDefined();
      expect(order?.address?.customerName).toBe('John Doe');
      expect(order?.items).toHaveLength(1);
    });

    it('should return cached response for same idempotency key and payload', async () => {
      const idempotencyKey = crypto.randomUUID();
      const payload = {
        storeId,
        customerName: 'Jane Smith',
        customerPhone: '0666001122',
        wilayaId,
        items: [{ productId, productVariantId, quantity: 1 }],
      };

      // First request
      const response1 = await request(app.getHttpServer())
        .post('/api/v1/checkout')
        .set('Cookie', [authToken])
        .set('x-csrf-token', csrfToken)
        .set('x-tenant-id', tenantId)
        .set('idempotency-key', idempotencyKey)
        .send(payload);

      expect(response1.status).toBe(HttpStatus.CREATED);

      // Second request (identical)
      const response2 = await request(app.getHttpServer())
        .post('/api/v1/checkout')
        .set('Cookie', [authToken])
        .set('x-csrf-token', csrfToken)
        .set('x-tenant-id', tenantId)
        .set('idempotency-key', idempotencyKey)
        .send(payload);

      expect(response2.status).toBe(HttpStatus.CREATED);
      expect(response2.body.data.id).toBe(response1.body.data.id); // Same order ID
    });

    it('should reject request with same idempotency key but different payload', async () => {
      const idempotencyKey = crypto.randomUUID();
      const payload1 = {
        storeId,
        items: [{ productId, productVariantId, quantity: 1 }],
      };

      const payload2 = {
        storeId,
        items: [{ productId, productVariantId, quantity: 2 }], // Different quantity
      };

      // First request
      await request(app.getHttpServer())
        .post('/api/v1/checkout')
        .set('Cookie', [authToken])
        .set('x-csrf-token', csrfToken)
        .set('x-tenant-id', tenantId)
        .set('idempotency-key', idempotencyKey)
        .send(payload1);

      // Second request (different payload)
      const response = await request(app.getHttpServer())
        .post('/api/v1/checkout')
        .set('Cookie', [authToken])
        .set('x-csrf-token', csrfToken)
        .set('x-tenant-id', tenantId)
        .set('idempotency-key', idempotencyKey)
        .send(payload2);

      expect(response.status).toBe(HttpStatus.CONFLICT);
    });
  });
});
