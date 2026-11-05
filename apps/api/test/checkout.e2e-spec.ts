import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus } from '@nestjs/common';
import request from 'supertest';
import * as crypto from 'crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';

describe('Checkout API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let authContext: TestAuthContext;
  let storeId: string;
  let productVariantId: string;
  let productId: string;
  let wilayaId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = await setupTestApp(moduleFixture);

    prisma = app.get<PrismaService>(PrismaService);

    await clearDatabase(prisma);

    authContext = await createTestAuthContext(app, prisma, {
      tenantName: 'Checkout Tenant',
      storeName: 'Checkout Store',
    });
    
    storeId = authContext.storeId;

    const wilaya = await prisma.wilaya.create({
      data: { id: '16', code: 16, nameAr: 'الجزائر', nameFr: 'Alger', nameEn: 'Algiers' },
    });
    wilayaId = wilaya.id;

    const product = await prisma.product.create({
      data: { tenantId: authContext.tenantId, storeId, name: 'Checkout Product', slug: 'checkout-product' },
    });
    productId = product.id;

    const variant = await prisma.productVariant.create({
      data: {
        tenantId: authContext.tenantId,
        productId: product.id,
        sku: 'CHK-001',
        price: 100,
      },
    });
    productVariantId = variant.id;

    const warehouse = await prisma.warehouse.create({
      data: { tenantId: authContext.tenantId, storeId, name: 'Main', code: 'W-01' },
    });

    await prisma.inventory.create({
      data: {
        tenantId: authContext.tenantId,
        warehouseId: warehouse.id,
        productVariantId: variant.id,
        availableStock: 50,
        reservedStock: 0,
      },
    });
  });

  afterAll(async () => {
    await clearDatabase(prisma);
    await prisma.$disconnect();
    await app.close();
  });

  describe('POST /api/v1/checkout', () => {
    it('should reject checkout without idempotency key', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/checkout')
        .set(getAuthHeaders(authContext))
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
        .set(getAuthHeaders(authContext))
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
        .set(getAuthHeaders(authContext))
        .set('idempotency-key', idempotencyKey)
        .send(payload);

      expect(response1.status).toBe(HttpStatus.CREATED);

      // Second request (identical)
      const response2 = await request(app.getHttpServer())
        .post('/api/v1/checkout')
        .set(getAuthHeaders(authContext))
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
        .set(getAuthHeaders(authContext))
        .set('idempotency-key', idempotencyKey)
        .send(payload1);

      // Second request (different payload)
      const response = await request(app.getHttpServer())
        .post('/api/v1/checkout')
        .set(getAuthHeaders(authContext))
        .set('idempotency-key', idempotencyKey)
        .send(payload2);

      expect(response.status).toBe(HttpStatus.CONFLICT);
    });
  });
});
