import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';

describe('Delivery Providers API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authContext: TestAuthContext;
  let storeId: string;
  let orderId: string;
  let order2Id: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = await setupTestApp(moduleFixture);
    prisma = app.get(PrismaService);

    await clearDatabase(prisma);

    authContext = await createTestAuthContext(app, prisma, {
      tenantName: 'Delivery Tenant',
      storeName: 'Del Store',
    });
    storeId = authContext.storeId;

    const customer = await prisma.customer.create({
      data: {
        tenantId: authContext.tenantId,
        firstName: 'Del',
        lastName: 'Customer',
        email: 'customer@example.com',
        phonePrimary: '123456789',
      }
    });

    const warehouse = await prisma.warehouse.create({
      data: { tenantId: authContext.tenantId, storeId, name: 'Del WH', code: 'WH-DEL' },
    });

    const wilaya = await prisma.wilaya.findFirst({ where: { code: 16 } }) || await prisma.wilaya.create({
      data: { id: '16', code: 16, nameAr: 'Alger', nameFr: 'Alger', nameEn: 'Algiers' },
    });

    const product = await prisma.product.create({
      data: { tenantId: authContext.tenantId, storeId, name: 'Del Product', slug: 'del-product' },
    });

    const variant = await prisma.productVariant.create({
      data: { tenantId: authContext.tenantId, productId: product.id, price: 100 },
    });

    await prisma.inventory.create({
      data: {
        tenantId: authContext.tenantId,
        warehouseId: warehouse.id,
        productVariantId: variant.id,
        availableStock: 50,
      }
    });

    // 3. Create an Order
    const order = await prisma.order.create({
      data: {
        tenantId: authContext.tenantId,
        storeId,
        customerId: customer.id,
        orderNumber: 'DEL-0001',
        subtotal: 100,
        total: 100,
        status: 'CONFIRMED',
        items: {
          create: {
            product: { connect: { id: product.id } },
            productVariant: { connect: { id: variant.id } },
            productName: 'Del Product',
            variantName: 'Del Variant',
            sku: 'SKU',
            unitPrice: 100,
            quantity: 1,
            totalPrice: 100,
          }
        },
        address: {
          create: {
            tenant: { connect: { id: authContext.tenantId } },
            customerName: 'Test Customer',
            customerPhone: '123456789',
            customerPhoneRaw: '123456789',
            address: '123 Test St',
            wilaya: { connect: { id: wilaya.id } }
          }
        }
      }
    });
    orderId = order.id;

    // 4. Create a second isolated Order for dynamic provider failure test
    const order2 = await prisma.order.create({
      data: {
        tenantId: authContext.tenantId,
        storeId,
        customerId: customer.id,
        orderNumber: 'DEL-0002',
        subtotal: 100,
        total: 100,
        status: 'CONFIRMED',
        items: {
          create: {
            product: { connect: { id: product.id } },
            productVariant: { connect: { id: variant.id } },
            productName: 'Del Product',
            variantName: 'Del Variant',
            sku: 'SKU',
            unitPrice: 100,
            quantity: 1,
            totalPrice: 100,
          }
        },
        address: {
          create: {
            tenant: { connect: { id: authContext.tenantId } },
            customerName: 'Test Customer',
            customerPhone: '123456789',
            customerPhoneRaw: '123456789',
            address: '123 Test St',
            wilaya: { connect: { id: wilaya.id } }
          }
        }
      }
    });
    order2Id = order2.id;
  });

  afterAll(async () => {
    await clearDatabase(prisma);
    await prisma.$disconnect();
    await app.close();
  });

  const getReq = (method: 'post' | 'get', url: string) => {
    return request(app.getHttpServer())[method](url)
      .set(getAuthHeaders(authContext));
  };

  describe('Delivery Provider Plugin Flow', () => {
    let shipmentId: string;

    it('should create a shipment for an order using MOCK provider', async () => {
      const res = await getReq('post', `/api/v1/shipments/order/${orderId}`)
        .send({ providerId: 'MOCK' });

      expect(res.status).toBe(HttpStatus.CREATED);
      expect(res.body.data.orderId).toBe(orderId);
      expect(res.body.data.packages[0].trackingNumber).toMatch(/^TRK-MOCK-/);
      
      shipmentId = res.body.data.id;
    });

    it('should sync shipment status asynchronously from provider', async () => {
      const res = await getReq('post', `/api/v1/shipments/${shipmentId}/sync`);

      expect(res.status).toBe(HttpStatus.CREATED);
      expect(res.body.data.status).toBeDefined();
    });

    it('should switch provider dynamically and return 404 for missing provider plugin', async () => {
      const res = await getReq('post', `/api/v1/shipments/order/${order2Id}`)
        .send({ providerId: 'NON_EXISTENT' });

      expect(res.status).toBe(HttpStatus.NOT_FOUND);
      expect(res.body.message).toContain('Shipping company NON_EXISTENT not found in configuration.');
    });
  });
});
