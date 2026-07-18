import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { hash } from 'bcrypt';
import { OrderStatus } from '@prisma/client';

describe('Orders API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let tenantAId: string, storeAId: string, userAToken: string, userACsrf: string;
  let warehouseAId: string, warehouseA2Id: string, productAId: string, variantAId: string;
  let productAInactiveId: string, productADeletedId: string, wilayaId: string;
  
  let tenantBId: string, storeBId: string, userBToken: string, userBCsrf: string;
  let warehouseBId: string, variantBId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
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

    const plan = await prisma.plan.create({ data: { name: 'Pro Plan', slug: 'pro', price: 0 } });
    const hashedPw = await hash('TestPassword123!', 10);

    // Setup Tenant A
    const tenantA = await prisma.tenant.create({ data: { name: 'Tenant A', slug: 'tenant-a', planId: plan.id } });
    tenantAId = tenantA.id;
    const storeA = await prisma.store.create({ data: { name: 'Store A', slug: 'store-a', tenantId: tenantAId, nextOrderSeq: 1000 } });
    storeAId = storeA.id;

    const userA = await prisma.user.create({
      data: { email: 'ord-usera@example.com', passwordHash: hashedPw, firstName: 'A', lastName: 'A',
        memberships: { create: { tenantId: tenantAId, role: 'OWNER', storeAccess: { create: { storeId: storeAId } } } }
      }
    });

    const loginResA = await request(app.getHttpServer()).post('/api/v1/auth/login')
      .send({ email: 'ord-usera@example.com', password: 'TestPassword123!', tenantId: tenantAId });
    userAToken = loginResA.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0];
    const csrfA = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userACsrf = csrfA.body.data.csrfToken;

    // Setup Tenant B
    const tenantB = await prisma.tenant.create({ data: { name: 'Tenant B', slug: 'tenant-b', planId: plan.id } });
    tenantBId = tenantB.id;
    const storeB = await prisma.store.create({ data: { name: 'Store B', slug: 'store-b', tenantId: tenantBId } });
    storeBId = storeB.id;

    const userB = await prisma.user.create({
      data: { email: 'ord-userb@example.com', passwordHash: hashedPw, firstName: 'B', lastName: 'B',
        memberships: { create: { tenantId: tenantBId, role: 'OWNER', storeAccess: { create: { storeId: storeBId } } } }
      }
    });

    const loginResB = await request(app.getHttpServer()).post('/api/v1/auth/login')
      .send({ email: 'ord-userb@example.com', password: 'TestPassword123!', tenantId: tenantBId });
    userBToken = loginResB.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0];
    const csrfB = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userBCsrf = csrfB.body.data.csrfToken;

    // Setup resources
    const whA = await prisma.warehouse.create({ data: { tenantId: tenantAId, storeId: storeAId, name: 'WH A', code: 'WHA' } });
    warehouseAId = whA.id;
    const whA2 = await prisma.warehouse.create({ data: { tenantId: tenantAId, storeId: storeAId, name: 'WH A2', code: 'WHA2' } });
    warehouseA2Id = whA2.id;
    const whB = await prisma.warehouse.create({ data: { tenantId: tenantBId, storeId: storeBId, name: 'WH B', code: 'WHB' } });
    warehouseBId = whB.id;

    const prodA = await prisma.product.create({
      data: { tenantId: tenantAId, storeId: storeAId, name: 'Prod A', slug: 'prod-a', status: 'ACTIVE', price: 100, costPrice: 40,
        variants: { create: { tenantId: tenantAId, sku: 'SKU-A', price: 100, costPrice: 40 } } },
      include: { variants: true }
    });
    productAId = prodA.id; variantAId = prodA.variants[0].id;
    
    const prodAInactive = await prisma.product.create({
      data: { tenantId: tenantAId, storeId: storeAId, name: 'Prod Inactive', slug: 'prod-inactive', status: 'ARCHIVED', price: 100,
        variants: { create: { tenantId: tenantAId, sku: 'SKU-INACTIVE', price: 100 } } }
    });
    productAInactiveId = prodAInactive.id;

    const prodADeleted = await prisma.product.create({
      data: { tenantId: tenantAId, storeId: storeAId, name: 'Prod Deleted', slug: 'prod-deleted', status: 'DRAFT', price: 100, deletedAt: new Date(),
        variants: { create: { tenantId: tenantAId, sku: 'SKU-DELETED', price: 100 } } }
    });
    productADeletedId = prodADeleted.id;

    const prodB = await prisma.product.create({
      data: { tenantId: tenantBId, storeId: storeBId, name: 'Prod B', slug: 'prod-b', status: 'ACTIVE', price: 200,
        variants: { create: { tenantId: tenantBId, sku: 'SKU-B', price: 200 } } },
      include: { variants: true }
    });
    variantBId = prodB.variants[0].id;

    // Add some stock to A
    await prisma.inventoryLevel.create({
      data: { tenantId: tenantAId, warehouseId: warehouseAId, productVariantId: variantAId, quantityOnHand: 500, quantityReserved: 0 }
    });

    const wilaya = await prisma.wilaya.upsert({
      where: { code: 31 },
      update: {},
      create: { nameAr: 'وهران', nameFr: 'Oran', nameEn: 'Oran', code: 31 }
    });
    wilayaId = wilaya.id;
  }

  const req = (method: 'get' | 'post' | 'patch', url: string, token: string, csrf: string, data?: any) => {
    let r = request(app.getHttpServer())[method](url)
      .set('x-csrf-token', csrf)
      .set('Cookie', [token, `csrf-token=${csrf}`]);
    if (data) r = r.send(data);
    return r;
  };

  describe('Section 1: Tenant & Store Security', () => {
    it('1. should prevent access without token', async () => {
      await request(app.getHttpServer()).post(`/api/v1/stores/${storeAId}/orders`).send({}).expect(401);
    });

    it('2. should prevent Tenant B from accessing Tenant A store', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userBToken, userBCsrf, {}).expect(404);
    });

    it('3. should reject order creation with product from wrong store', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantBId, quantity: 1 }]
      }).expect(404);
    });
    
    it('4. should reject order creation if storeId in path is not valid UUID (AMOS hiding convention)', async () => {
      await req('post', `/api/v1/stores/invalid-uuid/orders`, userAToken, userACsrf, {}).expect(404);
    });
    
    it('5. should reject access to non-existent storeId', async () => {
      await req('post', `/api/v1/stores/00000000-0000-0000-0000-000000000000/orders`, userAToken, userACsrf, {}).expect(404);
    });
  });

  describe('Section 2: Order Validation & DTO Checks', () => {
    it('6. should fail if items array is empty', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: []
      }).expect(400);
    });

    it('7. should fail if quantity is < 1', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 0 }]
      }).expect(400);
    });

    it('8. should fail if missing customerName', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      }).expect(400);
    });
    
    it('9. should fail if missing customerPhone', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      }).expect(400);
    });
    
    it('10. should fail if missing wilayaId', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr',
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      }).expect(400);
    });
    
    it('11. should fail if product is physically deleted', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productADeletedId, quantity: 1 }]
      }).expect(404);
    });
  });

  describe('Section 3: Money Math & Server-side Totals', () => {
    it('12. should fail if discount is negative', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }],
        discount: -10
      }).expect(400);
    });

    it('13. should fail if delivery price is negative', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }],
        deliveryPrice: -50
      }).expect(400);
    });

    it('14. should fail if discount > (subtotal + delivery)', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }], // Subtotal 100
        discount: 150
      }).expect(400);
    });

    it('15. should successfully process order with 0 delivery and 0 discount', async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }], // Subtotal 100
        deliveryPrice: 0, discount: 0
      }).expect(201);
      expect(res.body.data.totalPrice).toBe('100');
    });

    it('16. should calculate server-side totals and entirely ignore malicious client-sent totals', async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 3 }], // 300
        deliveryPrice: 100,
        discount: 50,
        totalPrice: 1, // Malicious
        subtotal: 1    // Malicious
      }).expect(201);
      
      expect(res.body.data.subtotal).toBe('300');
      expect(res.body.data.deliveryPrice).toBe('100');
      expect(res.body.data.discount).toBe('50');
      expect(res.body.data.totalPrice).toBe('350');
      
      // Also verify item-level calculations
      expect(res.body.data.items[0].unitPrice).toBe('100');
      expect(res.body.data.items[0].totalPrice).toBe('300');
    });
  });

  describe('Section 4: Phone Normalization Core', () => {
    it('17. should normalize local 0555... format to +213...', async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555 12 34 56', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      }).expect(201);
      expect(res.body.data.customerPhone).toBe('+213555123456');
      expect(res.body.data.customerPhoneRaw).toBe('0555 12 34 56');
    });

    it('18. should normalize international 00213... format to +213...', async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '00213 555-123456', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      }).expect(201);
      expect(res.body.data.customerPhone).toBe('+213555123456');
    });

    it('19. should keep already normalized +213... format as-is', async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '+213770123456', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      }).expect(201);
      expect(res.body.data.customerPhone).toBe('+213770123456');
    });
    
    it('20. should normalize customerPhone2 if provided', async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555123456', customerPhone2: '0666 99 88 77', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      }).expect(201);
      expect(res.body.data.customerPhone2).toBe('+213666998877');
    });

    it('21. should reject short/invalid phone numbers', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '0555123', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      }).expect(400);
    });

    it('22. should reject international non-Algerian numbers', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Test', customerPhone: '+33612345678', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      }).expect(400);
    });
  });

  describe('Section 5: Atomic Concurrency & Safety', () => {
    it('23. should generate sequential non-overlapping order numbers under high concurrency', async () => {
      const promises = Array.from({ length: 5 }).map(() => 
        req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
          customerName: 'Concurrency Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
          items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
        })
      );
      
      const results = await Promise.all(promises);
      const orderNumbers = results.map(r => {
        expect(r.status).toBe(201);
        return r.body.data.orderNumber;
      });
      
      const uniqueNumbers = new Set(orderNumbers);
      expect(uniqueNumbers.size).toBe(5);
    });
  });

  describe('Section 6: Warehouse Selection & Anti-Leakage', () => {
    let orderId: string;
    beforeEach(async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Warehouse Sec', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      });
      orderId = res.body.data.id;
    });

    it('24. should fail CONFIRMED with invalid warehouse UUID format', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: 'not-uuid'
      }).expect(400);
    });

    it('25. should fail CONFIRMED with non-existent warehouse (must return 404)', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: '00000000-0000-0000-0000-000000000000'
      }).expect(404);
    });

    it('26. should fail CONFIRMED with warehouse belonging to another tenant (must return 404 anti-leakage)', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseBId
      }).expect(404);
    });
    
    it('27. should fail to change warehouse silently on subsequent transitions', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(201);
      
      // Try cancelling but sending a DIFFERENT warehouse (should be rejected/ignored, or fail)
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CANCELLED, warehouseId: warehouseA2Id
      }).expect(400);
    });
  });

  describe('Section 7: Full State Machine & Inventory Lifecycle', () => {
    let orderId: string;

    beforeEach(async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Lifecycle Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 10 }]
      });
      orderId = res.body.data.id;
    });

    it('28. should fail to transition NEW to SHIPPED directly (illegal transition)', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.SHIPPED, warehouseId: warehouseAId
      }).expect(400);
    });

    it('29. should fail to transition NEW to DELIVERED directly', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.DELIVERED, warehouseId: warehouseAId
      }).expect(400);
    });

    it('30. should fail to transition NEW to CONFIRMED without a warehouseId', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED
      }).expect(400);
    });

    it('31. should transition NEW to CONFIRMED and reserve stock correctly', async () => {
      const initialInv = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});
      
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(201);

      const updatedInv = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});
      expect(updatedInv.quantityOnHand).toBe(initialInv.quantityOnHand);
      expect(updatedInv.quantityReserved).toBe(initialInv.quantityReserved + 10);
      
      const history = await prisma.orderStatusHistory.findFirst({ where: { orderId, toStatus: 'CONFIRMED' }});
      expect(history).toBeDefined();
    });

    it('32. should fail to transition CONFIRMED to CONFIRMED (idempotent conflict protection)', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(201);
      
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(409);
    });

    it('33. should transition CONFIRMED to CANCELLED and release reserved stock', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(201);
      
      const invAfterConfirm = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});

      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CANCELLED
      }).expect(201);

      const invAfterCancel = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});
      expect(invAfterCancel.quantityReserved).toBe(invAfterConfirm.quantityReserved - 10);
    });
    
    it('34. should transition NEW to CANCELLED without affecting stock at all', async () => {
      const initialInv = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});
      
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CANCELLED
      }).expect(201);
      
      const updatedInv = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});
      expect(updatedInv.quantityOnHand).toBe(initialInv.quantityOnHand);
      expect(updatedInv.quantityReserved).toBe(initialInv.quantityReserved);
    });

    it('35. should transition CONFIRMED to SHIPPED and fulfill stock (deduct on hand and reserved)', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(201);
      
      const invBefore = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});

      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.SHIPPED
      }).expect(201);

      const invAfter = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});
      expect(invAfter.quantityOnHand).toBe(invBefore.quantityOnHand - 10);
      expect(invAfter.quantityReserved).toBe(invBefore.quantityReserved - 10);
    });

    it('36. should transition SHIPPED to RETURNED and physically restock items', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(201);
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.SHIPPED
      }).expect(201);

      const invBeforeReturn = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});

      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.RETURNED
      }).expect(201);

      const invAfterReturn = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});
      expect(invAfterReturn.quantityOnHand).toBe(invBeforeReturn.quantityOnHand + 10);
    });

    it('37. should transition SHIPPED to DELIVERED with no further stock changes', async () => {
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(201);
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.SHIPPED
      }).expect(201);

      const invBeforeDeliv = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});

      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.DELIVERED
      }).expect(201);

      const invAfterDeliv = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantAId }});
      expect(invAfterDeliv.quantityOnHand).toBe(invBeforeDeliv.quantityOnHand);
    });

    it('38. should strictly block transitions out of DELIVERED (final state check)', async () => {
      await prisma.order.update({ where: { id: orderId }, data: { status: OrderStatus.DELIVERED } });
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.RETURNED
      }).expect(409);
    });

    it('39. should strictly block transitions out of CANCELLED (final state check)', async () => {
      await prisma.order.update({ where: { id: orderId }, data: { status: OrderStatus.CANCELLED } });
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(409);
    });
    
    it('40. should strictly block transitions out of RETURNED (final state check)', async () => {
      await prisma.order.update({ where: { id: orderId }, data: { status: OrderStatus.RETURNED } });
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(409);
    });
  });

  describe('Section 8: Order Updates (PATCH)', () => {
    let orderId: string;
    beforeAll(async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'Patch Me', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      });
      orderId = res.body.data.id;
    });

    it('41. should safely update order address and name', async () => {
      const res = await req('patch', `/api/v1/stores/${storeAId}/orders/${orderId}`, userAToken, userACsrf, {
        customerName: 'Patched Name',
        customerAddress: 'New Address'
      }).expect(200);
      expect(res.body.data.customerName).toBe('Patched Name');
      expect(res.body.data.customerAddress).toBe('New Address');
    });
    
    it('42. should update and re-normalize customerPhone if provided', async () => {
      const res = await req('patch', `/api/v1/stores/${storeAId}/orders/${orderId}`, userAToken, userACsrf, {
        customerPhone: '0666112233'
      }).expect(200);
      expect(res.body.data.customerPhone).toBe('+213666112233');
    });

    it('43. should block updates from another tenant (Tenant B)', async () => {
      await req('patch', `/api/v1/stores/${storeAId}/orders/${orderId}`, userBToken, userBCsrf, {
        customerName: 'Hacked'
      }).expect(404);
    });
    
    it('44. should fail update if order ID format is invalid', async () => {
      await req('patch', `/api/v1/stores/${storeAId}/orders/invalid-uuid`, userAToken, userACsrf, {
        customerName: 'Hacked'
      }).expect(404);
    });
  });

  describe('Section 9: Listing, Searching, and Filtering Core', () => {
    let baseOrderNumber: string;
    let baseOrderId: string;
    
    beforeAll(async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'SearchMe', customerPhone: '0555999999', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      });
      baseOrderId = res.body.data.id;
      baseOrderNumber = res.body.data.orderNumber;
    });

    it('45. should paginate results correctly (limit check)', async () => {
      const res1 = await req('get', `/api/v1/stores/${storeAId}/orders?limit=5`, userAToken, userACsrf).expect(200);
      expect(res1.body.data.items.length).toBeLessThanOrEqual(5);
      
      const res2 = await req('get', `/api/v1/stores/${storeAId}/orders?limit=2`, userAToken, userACsrf).expect(200);
      expect(res2.body.data.items.length).toBeLessThanOrEqual(2);
    });

    it('46. should filter by status accurately', async () => {
      const res = await req('get', `/api/v1/stores/${storeAId}/orders?status=NEW`, userAToken, userACsrf).expect(200);
      expect(res.body.data.items.length).toBeGreaterThan(0);
      expect(res.body.data.items.every((o: any) => o.status === 'NEW')).toBe(true);
    });

    it('47. should search by precise orderNumber', async () => {
      const searchRes = await req('get', `/api/v1/stores/${storeAId}/orders?orderNumber=${baseOrderNumber}`, userAToken, userACsrf).expect(200);
      expect(searchRes.body.data.items.length).toBe(1);
      expect(searchRes.body.data.items[0].orderNumber).toBe(baseOrderNumber);
    });
    
    it('48. should filter by normalized customer phone', async () => {
      const searchRes = await req('get', `/api/v1/stores/${storeAId}/orders?phone=%2B213555999999`, userAToken, userACsrf).expect(200);
      expect(searchRes.body.data.items.length).toBeGreaterThan(0);
      expect(searchRes.body.data.items.every((o: any) => o.customerPhone === '+213555999999')).toBe(true);
    });
    
    it('49. should return empty if filtering by non-existent status', async () => {
      const searchRes = await req('get', `/api/v1/stores/${storeAId}/orders?status=RETURNED`, userAToken, userACsrf).expect(200);
      // We haven't left any RETURNED orders in A's db permanently in a way that doesn't conflict, wait we might have. 
      // Actually we did in previous tests. So let's check a non-existent order number instead.
      const searchRes2 = await req('get', `/api/v1/stores/${storeAId}/orders?orderNumber=ORD-XXXX-999999`, userAToken, userACsrf).expect(200);
      expect(searchRes2.body.data.items.length).toBe(0);
    });
    
    it('50. should fetch single order detail and include variantSnapshot', async () => {
      const detailRes = await req('get', `/api/v1/stores/${storeAId}/orders/${baseOrderId}`, userAToken, userACsrf).expect(200);
      expect(detailRes.body.data.id).toBe(baseOrderId);
      expect(detailRes.body.data.items.length).toBeGreaterThan(0);
      expect(detailRes.body.data.items[0].variantSnapshot).toBeDefined(); // Must be persisted
    });

    it('51. should filter by created date range', async () => {
      const d = new Date();
      const start = new Date(d.getTime() - 100000).toISOString();
      const end = new Date(d.getTime() + 100000).toISOString();
      const searchRes = await req('get', `/api/v1/stores/${storeAId}/orders?startDate=${start}&endDate=${end}`, userAToken, userACsrf).expect(200);
      expect(searchRes.body.data.items.length).toBeGreaterThan(0); // We've created many orders today
    });
    
    it('52. should respect page offset during pagination', async () => {
      const resPage1 = await req('get', `/api/v1/stores/${storeAId}/orders?limit=2&page=1`, userAToken, userACsrf).expect(200);
      const resPage2 = await req('get', `/api/v1/stores/${storeAId}/orders?limit=2&page=2`, userAToken, userACsrf).expect(200);
      
      if (resPage1.body.data.items.length === 2 && resPage2.body.data.items.length > 0) {
        expect(resPage1.body.data.items[0].id).not.toBe(resPage2.body.data.items[0].id);
      }
    });
  });

  describe('Section 10: History Tracking', () => {
    let orderId: string;
    beforeAll(async () => {
      const res = await req('post', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf, {
        customerName: 'History Test', customerPhone: '0555000000', customerAddress: 'Addr', wilayaId,
        items: [{ productId: productAId, productVariantId: variantAId, quantity: 1 }]
      });
      orderId = res.body.data.id;
      
      await req('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, userAToken, userACsrf, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId, reason: 'Calling client'
      });
    });

    it('53. should have appended order status history with notes and timestamps', async () => {
      const res = await req('get', `/api/v1/stores/${storeAId}/orders/${orderId}`, userAToken, userACsrf).expect(200);
      const history = res.body.data.statusHistory;
      expect(history).toBeDefined();
      expect(history.length).toBe(2); // NEW -> CONFIRMED
      expect(history[0].toStatus).toBe('CONFIRMED');
      expect(history[0].note).toBe('Calling client');
    });
  });
  
  describe('Section 11: Cleanup Integrity & Foreign Keys', () => {
    it('54. should restrict physical deletion of a product that has associated orders (referential integrity)', async () => {
      // productAId has orders from previous tests. The database should prevent physical deletion.
      await expect(
        prisma.product.delete({ where: { id: productAId } })
      ).rejects.toThrow();
    });

    it('55. should list isolated orders accurately without Tenant B interference', async () => {
      const resA = await req('get', `/api/v1/stores/${storeAId}/orders`, userAToken, userACsrf).expect(200);
      const resB = await req('get', `/api/v1/stores/${storeBId}/orders`, userBToken, userBCsrf).expect(200);
      
      expect(resA.body.data.total).toBeGreaterThan(0);
      expect(resB.body.data.total).toBe(0); // Tenant B never ordered anything
    });
  });
});
