import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { VersioningType } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcrypt';
const request = require('supertest');

describe('Delivery Providers API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantId: string;
  let storeId: string;
  let orderId: string;
  let order2Id: string;
  let authToken: string;
  let csrfToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    const cookieParser = require('cookie-parser');
    app.use(cookieParser());
    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    
    const { TransformInterceptor } = require('../src/common/interceptors/transform.interceptor');
    const { HttpExceptionFilter } = require('../src/common/filters/http-exception.filter');
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    
    await app.init();
    prisma = app.get<PrismaService>(PrismaService);

    // 1. Create Tenant & User
    const plan = await prisma.plan.findFirst() || await prisma.plan.create({
      data: { name: 'Test Plan', slug: 'test-plan-dlv' }
    });

    const tenant = await prisma.tenant.create({
      data: { name: 'Delivery Tenant', slug: 'delivery-tenant', planId: plan.id },
    });
    tenantId = tenant.id;

    const pwd = await hash('password123', 10);
    const user = await prisma.user.create({
      data: {
        email: 'delivery@example.com',
        passwordHash: pwd,
        firstName: 'Del',
        lastName: 'User',
      },
    });

    await prisma.tenantMembership.create({
      data: { userId: user.id, tenantId: tenant.id },
    });

    const store = await prisma.store.create({
      data: { tenantId, name: 'Del Store', slug: 'del-store' },
    });
    storeId = store.id;

    const customer = await prisma.customer.create({
      data: {
        tenantId,
        firstName: 'Del',
        lastName: 'Customer',
        email: 'customer@example.com',
        phonePrimary: '123456789',
      }
    });

    const warehouse = await prisma.warehouse.create({
      data: { tenantId, name: 'Del WH', code: 'WH-DEL' },
    });

    const wilaya = await prisma.wilaya.findFirst({ where: { code: 16 } }) || await prisma.wilaya.create({
      data: { code: 16, nameAr: 'Alger', nameFr: 'Alger', nameEn: 'Algiers' },
    });

    const product = await prisma.product.create({
      data: { tenantId, storeId, name: 'Del Product', slug: 'del-product' },
    });

    const variant = await prisma.productVariant.create({
      data: { tenantId, productId: product.id, price: 100 },
    });

    await prisma.inventory.create({
      data: {
        tenantId,
        warehouseId: warehouse.id,
        productVariantId: variant.id,
        availableStock: 50,
      }
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'delivery@example.com', password: 'password123' });

    if (!loginRes.headers['set-cookie']) {
      throw new Error('Login failed: ' + JSON.stringify(loginRes.body));
    }
    
    authToken = loginRes.headers['set-cookie'].find((c: string) => c.startsWith('amos-access-token')).split(';')[0];

    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    
    if (csrfRes.body?.data?.csrfToken) {
      csrfToken = csrfRes.body.data.csrfToken;
    } else if (csrfRes.body?.csrfToken) {
      csrfToken = csrfRes.body.csrfToken;
    }

    // 3. Create an Order
    const order = await prisma.order.create({
      data: {
        tenantId,
        storeId,
        customerId: customer.id,
        orderNumber: 'DEL-0001',
        subtotal: 100,
        total: 100,
        status: 'CONFIRMED', // Set directly to confirmed for testing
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
            tenant: { connect: { id: tenantId } },
            customerName: 'Test Customer',
            customerPhone: '123456789',
            customerPhoneRaw: '123456789',
            address: '123 Test St',
            wilaya: { connect: { code: 16 } }
          }
        }
      }
    });
    orderId = order.id;

    // 4. Create a second isolated Order for dynamic provider failure test
    const order2 = await prisma.order.create({
      data: {
        tenantId,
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
            tenant: { connect: { id: tenantId } },
            customerName: 'Test Customer',
            customerPhone: '123456789',
            customerPhoneRaw: '123456789',
            address: '123 Test St',
            wilaya: { connect: { code: 16 } }
          }
        }
      }
    });
    order2Id = order2.id;
  });

  afterAll(async () => {
    await prisma.shipmentStatusHistory.deleteMany({ where: { shipment: { tenantId } } });
    await prisma.shipment.deleteMany({ where: { tenantId } });
    await prisma.orderAddress.deleteMany({ where: { order: { tenantId } } });
    await prisma.orderItem.deleteMany({ where: { order: { tenantId } } });
    await prisma.order.deleteMany({ where: { tenantId } });
    await prisma.customer.deleteMany({ where: { tenantId } });
    await prisma.inventory.deleteMany({ where: { tenantId } });
    await prisma.productVariant.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.warehouse.deleteMany({ where: { tenantId } });
    await prisma.store.deleteMany({ where: { tenantId } });
    await prisma.tenantMembership.deleteMany({ where: { tenantId } });
    await prisma.user.deleteMany({ where: { email: 'delivery@example.com' } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    
    await app.close();
  });

  const getReq = (method: 'post' | 'get', url: string) => {
    let req = request(app.getHttpServer())[method](url)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', [authToken, `csrf-token=${csrfToken}`])
      .set('x-tenant-id', tenantId);
    return req;
  };

  describe('Delivery Provider Plugin Flow', () => {
    let shipmentId: string;

    it('should create a shipment for an order using MOCK provider', async () => {
      const res = await getReq('post', `/api/v1/shipments/order/${orderId}`)
        .send({ providerId: 'MOCK_PROVIDER' });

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
    });
  });
});
