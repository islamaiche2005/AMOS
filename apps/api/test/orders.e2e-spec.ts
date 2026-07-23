import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';
import { OrderStatus } from '@prisma/client';

describe('Orders API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let authA: TestAuthContext;
  let authB: TestAuthContext;

  let productAId: string;
  let variantAId: string;
  let inventoryAId: string;

  const req = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, auth: TestAuthContext) => {
    const r = request(app.getHttpServer())[method](url);
    const headers = getAuthHeaders(auth);
    for (const [key, value] of Object.entries(headers)) {
      r.set(key, value as string);
    }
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
      tenantName: 'Tenant A',
      storeName: 'Store A',
      userEmail: 'orders-usera@example.com'
    });

    authB = await createTestAuthContext(app, prisma, {
      tenantName: 'Tenant B',
      storeName: 'Store B',
      userEmail: 'orders-userb@example.com'
    });

    // Create Warehouse A
    const warehouseA = await prisma.warehouse.create({
      data: { tenantId: authA.tenantId, name: 'Warehouse A', code: 'W-A' },
    });

    // Create Product and Variant A
    const productA = await prisma.product.create({
      data: { tenantId: authA.tenantId, storeId: authA.storeId, name: 'Product A', slug: 'product-a', visibility: 'PUBLIC' },
    });
    productAId = productA.id;

    const variantA = await prisma.productVariant.create({
      data: {
        tenantId: authA.tenantId,
        productId: productAId,
        price: 100,
        sku: 'SKU-A',
        inventory: {
          create: {
            tenantId: authA.tenantId,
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
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
    if (app) await app.close();
  });

  describe('Orders Engine', () => {
    let orderId: string;

    it('should reject order with zero quantity', () => {
      return req('post', '/api/v1/orders', authA)
        .send({
          storeId: authA.storeId,
          items: [
            { productId: productAId, productVariantId: variantAId, quantity: 0 }
          ],
        })
        .expect(HttpStatus.BAD_REQUEST);
    });

    it('should reject order with unavailable inventory', () => {
      return req('post', '/api/v1/orders', authA)
        .send({
          storeId: authA.storeId,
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
      return req('post', '/api/v1/orders', authB)
        .send({
          storeId: authA.storeId, // using tenant A storeId just to see if tenant B can order from it
          items: [
            { productId: productAId, productVariantId: variantAId, quantity: 1 }
          ],
        })
        .expect(HttpStatus.NOT_FOUND);
    });

    it('should create an order and reserve inventory', async () => {
      const res = await req('post', '/api/v1/orders', authA)
        .send({
          storeId: authA.storeId,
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
      const resA = await req('get', '/api/v1/orders', authA)
        .expect(HttpStatus.OK);
      expect(resA.body.data.items.length).toBe(1);

      const resB = await req('get', '/api/v1/orders', authB)
        .expect(HttpStatus.OK);
      expect(resB.body.data.items.length).toBe(0);
    });

    it('should get order details', () => {
      return req('get', `/api/v1/orders/${orderId}`, authA)
        .expect(HttpStatus.OK)
        .expect((res) => {
          expect(res.body.data.id).toBe(orderId);
          expect(res.body.data.items.length).toBe(1);
        });
    });

    it('should update status to CONFIRMED without releasing inventory', async () => {
      await req('patch', `/api/v1/orders/${orderId}/status`, authA)
        .send({ status: OrderStatus.CONFIRMED })
        .expect(HttpStatus.OK);

      const inventory = await prisma.inventory.findUnique({ where: { id: inventoryAId } });
      expect(inventory?.reservedStock).toBe(2);
    });

    it('should release inventory when cancelled', async () => {
      await req('patch', `/api/v1/orders/${orderId}/status`, authA)
        .send({ status: OrderStatus.CANCELLED })
        .expect(HttpStatus.OK);

      const inventory = await prisma.inventory.findUnique({ where: { id: inventoryAId } });
      expect(inventory?.physicalStock).toBe(10);
      expect(inventory?.reservedStock).toBe(0);
      expect(inventory?.availableStock).toBe(10);
    });

    it('should reject state change if already cancelled', () => {
      return req('patch', `/api/v1/orders/${orderId}/status`, authA)
        .send({ status: OrderStatus.SHIPPED })
        .expect(HttpStatus.BAD_REQUEST);
    });
  });
});
