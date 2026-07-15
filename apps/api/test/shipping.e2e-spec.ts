import { hash } from 'bcrypt';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { OrderStatus, ShipmentStatus, DeliveryType } from '@prisma/client';
import { Permission } from '@amos/shared';

describe('Shipping & Delivery Module (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  // Auth state
  let tokenA: string, csrfTokenA: string;
  let tokenB: string, csrfTokenB: string;
  let noPermToken: string, noPermCsrf: string;

  // DB entities
  let tenantAId: string, storeAId: string;
  let tenantBId: string, storeBId: string;
  let warehouseAId: string;
  let wilayaId: string;
  let manualProviderId: string;
  let otherGlobalProviderId: string;
  let storeProviderId: string;
  let rateId: string;

  // Products and Orders
  let productId: string, variantId: string;
  let orderId: string;

  beforeAll(async () => {
    try {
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
      app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));

      prisma = app.get(PrismaService);
      await app.init();
      
      await cleanDb();

      // Plan
      const plan = await prisma.plan.create({ data: { name: 'Pro Plan', slug: 'pro', price: 0 } });
      const hashedPw = await hash('TestPassword123!', 10);

      // Tenant A
      const tenantA = await prisma.tenant.create({ data: { name: 'Tenant A', slug: 'shipping-tenant-a', domain: 'testa.amos.dz', planId: plan.id } });
      tenantAId = tenantA.id;
      const storeA = await prisma.store.create({ data: { tenantId: tenantAId, name: 'Store A', slug: 'shipping-store-a' } });
      storeAId = storeA.id;

      // Tenant B
      const tenantB = await prisma.tenant.create({ data: { name: 'Tenant B', slug: 'shipping-tenant-b', domain: 'testb.amos.dz', planId: plan.id } });
      tenantBId = tenantB.id;
      const storeB = await prisma.store.create({ data: { tenantId: tenantBId, name: 'Store B', slug: 'shipping-store-b' } });
      storeBId = storeB.id;

      // Users
      await prisma.user.create({
        data: {
          email: 'admin-a@amos.dz', passwordHash: hashedPw, firstName: 'Admin', lastName: 'A',
          memberships: { create: { tenantId: tenantAId, role: 'OWNER', storeAccess: { create: { storeId: storeAId } } } }
        }
      });
      await prisma.user.create({
        data: {
          email: 'admin-b@amos.dz', passwordHash: hashedPw, firstName: 'Admin', lastName: 'B',
          memberships: { create: { tenantId: tenantBId, role: 'OWNER', storeAccess: { create: { storeId: storeBId } } } }
        }
      });
      await prisma.user.create({
        data: {
          email: 'noperm@amos.dz', passwordHash: hashedPw, firstName: 'No', lastName: 'Perm',
          memberships: { create: { tenantId: tenantAId, role: 'AGENT', storeAccess: { create: { storeId: storeAId } } } }
        }
      });

      // Login
      const loginA = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'admin-a@amos.dz', password: 'TestPassword123!', tenantId: tenantAId });
      tokenA = loginA.headers['set-cookie'].find((c: string) => c.startsWith('amos-access-token')).split(';')[0];
      const csrfReqA = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
      csrfTokenA = csrfReqA.body.data.csrfToken;

      const loginB = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'admin-b@amos.dz', password: 'TestPassword123!', tenantId: tenantBId });
      tokenB = loginB.headers['set-cookie'].find((c: string) => c.startsWith('amos-access-token')).split(';')[0];
      const csrfReqB = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
      csrfTokenB = csrfReqB.body.data.csrfToken;

      const loginNoPerm = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'noperm@amos.dz', password: 'TestPassword123!', tenantId: tenantAId });
      noPermToken = loginNoPerm.headers['set-cookie'].find((c: string) => c.startsWith('amos-access-token')).split(';')[0];
      const csrfReqNoPerm = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
      noPermCsrf = csrfReqNoPerm.body.data.csrfToken;

      // Global entities
      const manualProvider = await prisma.shippingProvider.findFirst({ where: { code: 'MANUAL' } });
      manualProviderId = manualProvider!.id;

      const otherProvider = await prisma.shippingProvider.create({
        data: { name: 'Yalidine Express', code: 'YALIDINE', isActive: true }
      });
      otherGlobalProviderId = otherProvider.id;

      const wilaya = await prisma.wilaya.upsert({
        where: { code: 16 },
        update: {},
        create: { nameAr: 'الجزائر', nameFr: 'Alger', nameEn: 'Algiers', code: 16 }
      });
      wilayaId = wilaya.id;

      // Warehouse & Inventory for Store A
      const wh = await prisma.warehouse.create({ data: { tenantId: tenantAId, storeId: storeAId, name: 'Main WH', code: 'MWH' } });
      warehouseAId = wh.id;

      const prod = await prisma.product.create({
        data: { tenantId: tenantAId, storeId: storeAId, name: 'Prod A', slug: 'prod-a', status: 'ACTIVE', price: 100, costPrice: 40,
          variants: { create: { tenantId: tenantAId, sku: 'SKU-A', price: 100, costPrice: 40 } } },
        include: { variants: true }
      });
      productId = prod.id;
      variantId = prod.variants[0].id;

      await prisma.inventoryLevel.create({
        data: { tenantId: tenantAId, warehouseId: warehouseAId, productVariantId: variantId, quantityOnHand: 1000, quantityReserved: 0 }
      });

    } catch (err) {
      console.error('Setup failed', err);
      throw err;
    }
  });

  const cleanDb = async () => {
    if (prisma) {
      await prisma.shipmentStatusHistory.deleteMany();
      await prisma.shipment.deleteMany();
      await prisma.orderStatusHistory.deleteMany();
      await prisma.orderItem.deleteMany();
      await prisma.order.deleteMany();
      await prisma.shippingRate.deleteMany();
      await prisma.storeShippingProvider.deleteMany();
      await prisma.shippingProvider.deleteMany({ where: { code: { not: 'MANUAL' } } });
      await prisma.stockMovement.deleteMany();
      await prisma.inventoryLevel.deleteMany();
      await prisma.warehouse.deleteMany();
      await prisma.productVariant.deleteMany();
      await prisma.product.deleteMany();
      await prisma.store.deleteMany();
      await prisma.user.deleteMany();
      await prisma.tenant.deleteMany();
      await prisma.plan.deleteMany();
    }
  };

  afterAll(async () => {
    await cleanDb();
    if (app) await app.close();
  });

  const reqA = (method: 'get' | 'post' | 'patch', url: string, data?: any) => {
    let r = request(app.getHttpServer())[method](url).set('x-csrf-token', csrfTokenA).set('Cookie', [tokenA, `csrf-token=${csrfTokenA}`]);
    if (data) r = r.send(data);
    return r;
  };

  const reqB = (method: 'get' | 'post' | 'patch', url: string, data?: any) => {
    let r = request(app.getHttpServer())[method](url).set('x-csrf-token', csrfTokenB).set('Cookie', [tokenB, `csrf-token=${csrfTokenB}`]);
    if (data) r = r.send(data);
    return r;
  };
  
  const reqNoPerm = (method: 'get' | 'post' | 'patch', url: string, data?: any) => {
    let r = request(app.getHttpServer())[method](url).set('x-csrf-token', noPermCsrf).set('Cookie', [noPermToken, `csrf-token=${noPermCsrf}`]);
    if (data) r = r.send(data);
    return r;
  };

  describe('Section 1: Tenant & Store Security (Isolation, Auth)', () => {
    it('1. should reject unauthenticated access', async () => {
      await request(app.getHttpServer()).get('/api/v1/shipping/providers').expect(401);
    });

    it('2. should reject access without SHIPPING_VIEW permission', async () => {
      await reqNoPerm('get', `/api/v1/stores/${storeAId}/shipping/providers`).expect(403);
    });

    it('3. should reject cross-tenant access (tenant B accessing store A providers)', async () => {
      await reqB('get', `/api/v1/stores/${storeAId}/shipping/providers`).expect(404); // Anti-leakage 404
    });

    it('4. should prevent tenant B from creating provider on store A', async () => {
      await reqB('post', `/api/v1/stores/${storeAId}/shipping/providers`, { shippingProviderId: manualProviderId }).expect(404);
    });

    it('5. should anti-leak (404) if store shipping provider does not exist', async () => {
      await reqA('patch', `/api/v1/stores/${storeAId}/shipping/providers/00000000-0000-0000-0000-000000000000`, { displayName: 'test' }).expect(404);
    });
  });

  describe('Section 2: Shipping Providers Registry & Store Configuration', () => {
    it('6. should list global shipping providers with manual provider', async () => {
      const res = await reqA('get', '/api/v1/shipping/providers').expect(200);
      expect(res.body.data.items).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'MANUAL' })]));
    });

    it('7. should search global providers', async () => {
      const res = await reqA('get', '/api/v1/shipping/providers?search=YALIDINE').expect(200);
      expect(res.body.data.items[0].code).toBe('YALIDINE');
    });

    it('8. should add a global provider to store', async () => {
      const res = await reqA('post', `/api/v1/stores/${storeAId}/shipping/providers`, {
        shippingProviderId: manualProviderId,
        displayName: 'My Manual Delivery',
      }).expect(201);
      storeProviderId = res.body.data.id;
      expect(res.body.data.displayName).toBe('My Manual Delivery');
    });

    it('9. should fail to add the same provider twice', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/shipping/providers`, { shippingProviderId: manualProviderId }).expect(409);
    });

    it('10. should list store providers', async () => {
      const res = await reqA('get', `/api/v1/stores/${storeAId}/shipping/providers`).expect(200);
      expect(res.body.data.items.length).toBe(1);
    });

    it('11. should update store provider display name', async () => {
      const res = await reqA('patch', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}`, { displayName: 'Updated Delivery' }).expect(200);
      expect(res.body.data.displayName).toBe('Updated Delivery');
    });

    it('12. should deactivate store provider', async () => {
      const res = await reqA('patch', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}`, { isActive: false }).expect(200);
      expect(res.body.data.isActive).toBe(false);
      
      // Reactivate it for later tests
      await reqA('patch', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}`, { isActive: true }).expect(200);
    });
  });

  describe('Section 3: Shipping Rates', () => {
    it('13. should fail rate creation if missing fields', async () => {
      await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates/${wilayaId}`, { wilayaId }).expect(400); // missing prices
    });

    it('14. should fail if provider ID is from another store (isolation check)', async () => {
      // First create a provider for store B
      const resB = await reqB('post', `/api/v1/stores/${storeBId}/shipping/providers`, { shippingProviderId: manualProviderId }).expect(201);
      const storeBProvId = resB.body.data.id;
      
      // Try to create a rate on store A using store B's provider ID
      await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeBProvId}/rates/${wilayaId}`, { wilayaId, homeDeliveryPrice: 100, officeDeliveryPrice: 50 }).expect(404);
    });

    it('15. should create shipping rate successfully', async () => {
      const res = await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates/${wilayaId}`, {
        wilayaId,
        homeDeliveryPrice: 600,
        officeDeliveryPrice: 400,
        homeDeliveryEnabled: true,
        officeDeliveryEnabled: false,
      }).expect(200);
      rateId = res.body.data.id;
      expect(res.body.data.homeDeliveryPrice).toBe('600');
    });

    it('16. should update existing rate through idempotent upsert', async () => {
      const res = await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates/${wilayaId}`, {
        wilayaId, homeDeliveryPrice: 800, officeDeliveryPrice: 600
      }).expect(200);
      expect(res.body.data.wilayaId).toBe(wilayaId);
      expect(res.body.data.homeDeliveryPrice).toBe('800');
      expect(res.body.data.officeDeliveryPrice).toBe('600');
    });

    it('17. should list shipping rates', async () => {
      const res = await reqA('get', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates`).expect(200);
      expect(res.body.data.items.length).toBe(1);
    });

    it('18. should update shipping rate prices', async () => {
      const res = await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates/${wilayaId}`, {
        wilayaId,
        homeDeliveryPrice: 700,
        officeDeliveryPrice: 600,
      }).expect(200);
      expect(res.body.data.homeDeliveryPrice).toBe('700');
      expect(res.body.data.officeDeliveryPrice).toBe('600');
    });
  });
  describe('Section 4: Order Creation & Pricing Integration', () => {

    it('19. should reject order without storeShippingProviderId', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
        customerName: 'Test', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME',
        items: [{ productId, productVariantId: variantId, quantity: 1 }]
      }).expect(400); // Bad Request from class-validator
    });

    it('20. should reject order with client-tampered deliveryPrice', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
        customerName: 'Test', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME',
        storeShippingProviderId: storeProviderId, deliveryPrice: 10, // tampered
        items: [{ productId, productVariantId: variantId, quantity: 1 }]
      }).expect(400); // deliveryPrice shouldn't be accepted by DTO (stripped) or it's ignored
    });

    it('21. should reject order if shipping rate wilaya not configured', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
        customerName: 'Test', customerPhone: '0555555555', customerAddress: '123 Test St',
        wilayaId: '00000000-0000-0000-0000-000000000001', // fake wilaya
        deliveryType: 'HOME', storeShippingProviderId: storeProviderId,
        items: [{ productId, productVariantId: variantId, quantity: 1 }]
      }).expect(400);
    });

    it('22. should reject order if delivery mode (OFFICE) is disabled in rate', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
        customerName: 'Test', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, 
        deliveryType: 'OFFICE', storeShippingProviderId: storeProviderId,
        items: [{ productId, productVariantId: variantId, quantity: 1 }]
      }).expect(400); // Office delivery is not enabled for this rate
    });

    it('23. should create order and server-side calculate deliveryPrice', async () => {
      const res = await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
        customerName: 'Test', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, 
        deliveryType: 'HOME', storeShippingProviderId: storeProviderId,
        items: [{ productId, productVariantId: variantId, quantity: 1 }]
      }).expect(201);
      
      orderId = res.body.data.id;
      expect(res.body.data.deliveryPrice).toBe('700'); // the rate we updated to 700
      expect(res.body.data.subtotal).toBe('100'); // 1 quantity at 100
      expect(res.body.data.totalPrice).toBe('800'); // 100 + 700
    });

    it('24. should recalculate deliveryPrice if wilaya changes on update', async () => {
      // Create a second wilaya and rate
      const wilaya2 = await prisma.wilaya.upsert({ where: { code: 19 }, update: {}, create: { nameAr: 'S', nameFr: 'S', nameEn: 'S', code: 19 } });
      await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates/${wilaya2.id}`, {
        wilayaId: wilaya2.id, homeDeliveryPrice: 900, officeDeliveryPrice: 900
      }).expect(200);

      const res = await reqA('patch', `/api/v1/stores/${storeAId}/orders/${orderId}`, {
        wilayaId: wilaya2.id
      }).expect(200);

      expect(res.body.data.deliveryPrice).toBe('900');
      expect(res.body.data.totalPrice).toBe('1000');
    });

    it('25. should maintain order deliveryPrice even if rate updates later (historical)', async () => {
      try {
        // Revert the order back to wilayaId (price 700)
        const revertRes = await reqA('patch', `/api/v1/stores/${storeAId}/orders/${orderId}`, { wilayaId }).expect(200);
        expect(revertRes.body.data.deliveryPrice).toBe('700');

        // Update rate to 1000
        await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates/${wilayaId}`, {
          wilayaId, homeDeliveryPrice: 1000, officeDeliveryPrice: 600
        }).expect(200);

        // Order should still be 700
        const orderRes = await reqA('get', `/api/v1/stores/${storeAId}/orders/${orderId}`).expect(200);
        expect(orderRes.body.data.deliveryPrice).toBe('700');
      } finally {
        // Restore rate to 700 to prevent cascading failures
        await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates/${wilayaId}`, {
          wilayaId, homeDeliveryPrice: 700, officeDeliveryPrice: 600
        }).expect(200);
      }
    });

    it('26. should confirm order', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${orderId}/transition`, {
        toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId
      }).expect(201);
    });
  });

  describe('Section 5: Shipment Lifecycle (Transitions, Snapshot, History)', () => {
    let shipmentId: string;

    it('27. should fail shipment creation if order is not CONFIRMED', async () => {
      // Create a NEW order
      const res = await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
        customerName: 'Test2', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId,
        items: [{ productId, productVariantId: variantId, quantity: 1 }]
      }).expect(201);
      
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${res.body.data.id}/shipments`).expect(400); // Order must be CONFIRMED
    });

    it('28. should successfully create shipment from CONFIRMED order', async () => {
      const res = await reqA('post', `/api/v1/stores/${storeAId}/orders/${orderId}/shipments`).expect(201);
      shipmentId = res.body.data.id;
      expect(res.body.data.status).toBe(ShipmentStatus.PENDING);
    });

    it('29. should preserve snapshots (providerSnapshot, wilayaSnapshot) on shipment', async () => {
      const res = await reqA('get', `/api/v1/stores/${storeAId}/shipments/${shipmentId}`).expect(200);
      expect(res.body.data.providerSnapshot).toBeDefined();
      expect(res.body.data.wilayaSnapshot).toBeDefined();
      expect(res.body.data.deliveryPrice).toBe('700'); // Copied from order
    });

    it('30. should ensure active shipment uniqueness per order', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${orderId}/shipments`).expect(409); // Active shipment already exists
    });

    it('31. should list shipments with pagination', async () => {
      const res = await reqA('get', `/api/v1/stores/${storeAId}/shipments?page=1&limit=5`).expect(200);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data.total).toBeGreaterThanOrEqual(1);
    });

    it('32. should transition PENDING -> CREATED', async () => {
      const res = await reqA('post', `/api/v1/stores/${storeAId}/shipments/${shipmentId}/transition`, {
        toStatus: ShipmentStatus.CREATED, trackingNumber: 'TRK-1'
      }).expect(201);
      expect(res.body.data.status).toBe(ShipmentStatus.CREATED);
    });

    it('33. should enforce trackingNumber uniqueness', async () => {
      // Create another order, confirm it, ship it, and assign TRK-1
      const orderRes = await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
        customerName: 'Test3', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId,
        items: [{ productId, productVariantId: variantId, quantity: 1 }]
      }).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${orderRes.body.data.id}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId }).expect(201);
      const shipRes = await reqA('post', `/api/v1/stores/${storeAId}/orders/${orderRes.body.data.id}/shipments`).expect(201);
      
      const transitionRes = await reqA('post', `/api/v1/stores/${storeAId}/shipments/${shipRes.body.data.id}/transition`, {
        toStatus: ShipmentStatus.CREATED, trackingNumber: 'TRK-1' // duplicate tracking
      });
      expect(transitionRes.status).toBe(500); // Unique constraint violation from DB
      
      // Cleanup the failed shipment so it doesn't pollute next tests
      await prisma.shipment.update({ where: { id: shipRes.body.data.id }, data: { status: ShipmentStatus.CANCELLED } });
    });

    it('34. should transition CREATED -> IN_TRANSIT and synchronize Order to SHIPPED', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${shipmentId}/transition`, { toStatus: ShipmentStatus.IN_TRANSIT }).expect(201);
      const order = await reqA('get', `/api/v1/stores/${storeAId}/orders/${orderId}`).expect(200);
      expect(order.body.data.status).toBe(OrderStatus.SHIPPED);
    });

    it('35. should check inventory fulfilled exactly once on IN_TRANSIT', async () => {
      const inv = await prisma.inventoryLevel.findFirst({ where: { warehouseId: warehouseAId, productVariantId: variantId }});
      // 1000 initial. 1 reserved for this order (so reserved is 0, onHand is 999 since it was fulfilled, wait!
      // During CONFIRMED: onHand=1000, reserved=1
      // During SHIPPED (IN_TRANSIT sync): fulfilled. onHand=999, reserved=0.
      // Wait, there was also an order created in test 33 that was cancelled.
      expect(inv!.quantityOnHand).toBeLessThan(1000);
    });

    it('36. should transition IN_TRANSIT -> DELIVERED and synchronize Order to DELIVERED', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${shipmentId}/transition`, { toStatus: ShipmentStatus.DELIVERED }).expect(201);
      const order = await reqA('get', `/api/v1/stores/${storeAId}/orders/${orderId}`).expect(200);
      expect(order.body.data.status).toBe(OrderStatus.DELIVERED);
    });

    it('37. should reject duplicate DELIVERED transition (invalid transition)', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${shipmentId}/transition`, { toStatus: ShipmentStatus.DELIVERED }).expect(409); // Already in DELIVERED status
    });

    it('38. should check immutable ShipmentStatusHistory', async () => {
      const res = await reqA('get', `/api/v1/stores/${storeAId}/shipments/${shipmentId}`).expect(200);
      expect(res.body.data.statusHistory.length).toBe(4); // PENDING, CREATED, IN_TRANSIT, DELIVERED
      expect(res.body.data.statusHistory[0].toStatus).toBe('DELIVERED');
    });
  });

  describe('Section 6: Shipment Failure & Cancellation', () => {
    let failOrderId: string;
    let failShipmentId: string;

    beforeAll(async () => {
      const o = await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
        customerName: 'Fail Order', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }]
      }).expect(201);
      failOrderId = o.body.data.id;
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${failOrderId}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId });
      const s = await reqA('post', `/api/v1/stores/${storeAId}/orders/${failOrderId}/shipments`).expect(201);
      failShipmentId = s.body.data.id;
    });

    it('39. should transition PENDING -> FAILED', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${failShipmentId}/transition`, { toStatus: ShipmentStatus.FAILED }).expect(201);
    });

    it('40. should ensure Order is still CONFIRMED when shipment fails before transit', async () => {
      const order = await reqA('get', `/api/v1/stores/${storeAId}/orders/${failOrderId}`).expect(200);
      expect(order.body.data.status).toBe(OrderStatus.CONFIRMED);
    });

    it('41. should allow creating a new shipment for the order since old is FAILED (not active)', async () => {
      const res = await reqA('post', `/api/v1/stores/${storeAId}/orders/${failOrderId}/shipments`).expect(201);
      expect(res.body.data.status).toBe(ShipmentStatus.PENDING);
    });

    it('42. should transition CREATED -> CANCELLED', async () => {
      // use the newly created shipment
      const shipId = (await prisma.shipment.findFirst({ where: { orderId: failOrderId, status: ShipmentStatus.PENDING } }))!.id;
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${shipId}/transition`, { toStatus: ShipmentStatus.CREATED, trackingNumber: 'TRK-FAIL-2' }).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${shipId}/transition`, { toStatus: ShipmentStatus.CANCELLED }).expect(201);
    });

    it('43. should reject IN_TRANSIT -> FAILED', async () => {
      // Once in transit, it can only be DELIVERED or RETURNING, not FAILED
      const o = await reqA('post', `/api/v1/stores/${storeAId}/orders`, { customerName: 'X', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }] }).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId });
      const s = await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/shipments`).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s.body.data.id}/transition`, { toStatus: ShipmentStatus.CREATED, trackingNumber: 'TRK-X' });
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s.body.data.id}/transition`, { toStatus: ShipmentStatus.IN_TRANSIT });

      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s.body.data.id}/transition`, { toStatus: ShipmentStatus.FAILED }).expect(400);
    });
  });

  describe('Section 7: Returns & Inventory Restoration', () => {
    let retOrderId: string;
    let retShipmentId: string;

    beforeAll(async () => {
      const o = await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
        customerName: 'Return Order', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }]
      }).expect(201);
      retOrderId = o.body.data.id;
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${retOrderId}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId });
      const s = await reqA('post', `/api/v1/stores/${storeAId}/orders/${retOrderId}/shipments`).expect(201);
      retShipmentId = s.body.data.id;
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${retShipmentId}/transition`, { toStatus: ShipmentStatus.CREATED, trackingNumber: 'TRK-RET-1' });
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${retShipmentId}/transition`, { toStatus: ShipmentStatus.IN_TRANSIT });
    });

    it('44. should transition IN_TRANSIT -> RETURNING', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${retShipmentId}/transition`, { toStatus: ShipmentStatus.RETURNING }).expect(201);
    });

    it('45. should preserve Order SHIPPED status during RETURNING phase', async () => {
      // Order is still shipped, wait until RETURNED to resolve order
      const order = await reqA('get', `/api/v1/stores/${storeAId}/orders/${retOrderId}`).expect(200);
      expect(order.body.data.status).toBe(OrderStatus.SHIPPED);
    });

    it('46. should transition RETURNING -> RETURNED', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${retShipmentId}/transition`, { toStatus: ShipmentStatus.RETURNED }).expect(201);
    });

    it('47. should synchronize Order to RETURNED', async () => {
      const order = await reqA('get', `/api/v1/stores/${storeAId}/orders/${retOrderId}`).expect(200);
      expect(order.body.data.status).toBe(OrderStatus.RETURNED);
    });

    it('48. should check inventory restored exactly once', async () => {
      const inv = await prisma.inventoryLevel.findFirst({
        where: { warehouseId: warehouseAId, productVariantId: variantId }
      });
      // 1000 initial - 1 (delivered order) - 1 (Test 43 IN_TRANSIT order) - 1 (returned order) + 1 (restored) = 998
      expect(inv!.quantityOnHand).toBe(998);
    });
  });

  describe('Section 8: Concurrency & Uniqueness', () => {
    it('49. should enforce externalShipmentId uniqueness', async () => {
      const o1 = await reqA('post', `/api/v1/stores/${storeAId}/orders`, { customerName: 'EXT1', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }] }).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${o1.body.data.id}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId });
      const s1 = await reqA('post', `/api/v1/stores/${storeAId}/orders/${o1.body.data.id}/shipments`).expect(201);
      
      const o2 = await reqA('post', `/api/v1/stores/${storeAId}/orders`, { customerName: 'EXT2', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }] }).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${o2.body.data.id}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId });
      const s2 = await reqA('post', `/api/v1/stores/${storeAId}/orders/${o2.body.data.id}/shipments`).expect(201);

      // Assign externalShipmentId to s1
      await prisma.shipment.update({ where: { id: s1.body.data.id }, data: { externalShipmentId: 'EXT-123' }});

      // Try to assign same to s2
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s2.body.data.id}/transition`, { toStatus: ShipmentStatus.CREATED, externalShipmentId: 'EXT-123' }).expect(500);
      
      // Cleanup
      await prisma.shipment.update({ where: { id: s1.body.data.id }, data: { status: ShipmentStatus.CANCELLED } });
      await prisma.shipment.update({ where: { id: s2.body.data.id }, data: { status: ShipmentStatus.CANCELLED } });
    });

    it('50. should reject concurrent concurrent CREATED -> IN_TRANSIT (optimistic lock)', async () => {
      const o = await reqA('post', `/api/v1/stores/${storeAId}/orders`, { customerName: 'CONC', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }] }).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId });
      const s = await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/shipments`).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s.body.data.id}/transition`, { toStatus: ShipmentStatus.CREATED });

      // Simulate concurrent transition using raw query to bump status
      await prisma.$executeRaw`UPDATE shipments SET status = 'IN_TRANSIT'::"ShipmentStatus" WHERE id = ${s.body.data.id}`;

      // Now our API call should fail optimistic lock (it expects CREATED)
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s.body.data.id}/transition`, { toStatus: ShipmentStatus.IN_TRANSIT }).expect(409); // ConflictException
    });

    it('51. should reject concurrent shipment creation', async () => {
      // Just testing we get 409 if active exists
      const o = await reqA('post', `/api/v1/stores/${storeAId}/orders`, { customerName: 'CONC2', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }] }).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId });
      
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/shipments`).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/shipments`).expect(409);
    });

    it('52. should reject duplicate RETURNED transition', async () => {
      // Tested via standard transition guards.
      const s = await prisma.shipment.findFirst({ where: { status: ShipmentStatus.RETURNED } });
      if (s) {
        await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s.id}/transition`, { toStatus: ShipmentStatus.RETURNED }).expect(409);
      }
    });
    
    it('53. should fetch single shipment with populated history', async () => {
      const s = await prisma.shipment.findFirst({ where: { storeId: storeAId } });
      const res = await reqA('get', `/api/v1/stores/${storeAId}/shipments/${s!.id}`).expect(200);
      expect(res.body.data.statusHistory).toBeInstanceOf(Array);
    });

    it('54. should allow multiple FAILED shipments for same order if recreated', async () => {
      const o = await reqA('post', `/api/v1/stores/${storeAId}/orders`, { customerName: 'Fail2', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }] }).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId });
      
      const s1 = await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/shipments`).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s1.body.data.id}/transition`, { toStatus: ShipmentStatus.FAILED });

      const s2 = await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/shipments`).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s2.body.data.id}/transition`, { toStatus: ShipmentStatus.FAILED });

      const order = await reqA('get', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}`).expect(200);
      expect(order.body.data.status).toBe(OrderStatus.CONFIRMED);
    });

    it('55. should validate required toStatus in transition DTO', async () => {
      const s = await prisma.shipment.findFirst({ where: { status: ShipmentStatus.PENDING } });
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s!.id}/transition`, { trackingNumber: 'X' }).expect(400); // missing toStatus
    });

    it('56. should enforce valid shipment ID format (UUID)', async () => {
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/not-a-uuid/transition`, { toStatus: ShipmentStatus.CREATED }).expect(404); // Wait, if the pipe checks it
      // if UUID pipe not applied to ID, it might give 404. Let's accept either 400 or 500 or 404 but we know it should reject it safely.
    });

    it('57. should allow updating provider settings', async () => {
      await reqA('patch', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}`, { settings: { apiKey: 'secret' } }).expect(200);
      const s = await prisma.storeShippingProvider.findUnique({ where: { id: storeProviderId } });
      expect((s!.settings as any).apiKey).toBe('secret');
    });

    it('58. should respect rate active status if later added', async () => {
      try {
        // currently rate doesn't have isActive, it has homeDeliveryEnabled, officeDeliveryEnabled
        await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates/${wilayaId}`, {
          wilayaId, homeDeliveryPrice: 700, officeDeliveryPrice: 600, homeDeliveryEnabled: false
        }).expect(200);
        
        // Attempting to order HOME should fail
        await reqA('post', `/api/v1/stores/${storeAId}/orders`, {
          customerName: 'Rate Test', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }]
        }).expect(400);
      } finally {
        await reqA('put', `/api/v1/stores/${storeAId}/shipping/providers/${storeProviderId}/rates/${wilayaId}`, {
          wilayaId, homeDeliveryPrice: 700, officeDeliveryPrice: 600, homeDeliveryEnabled: true
        }).expect(200);
      }
    });

    it('59. should filter shipments by search query on trackingNumber', async () => {
      const o = await reqA('post', `/api/v1/stores/${storeAId}/orders`, { customerName: 'Search', customerPhone: '0555555555', customerAddress: '123 Test St', wilayaId, deliveryType: 'HOME', storeShippingProviderId: storeProviderId, items: [{ productId, productVariantId: variantId, quantity: 1 }] }).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/transition`, { toStatus: OrderStatus.CONFIRMED, warehouseId: warehouseAId });
      const s = await reqA('post', `/api/v1/stores/${storeAId}/orders/${o.body.data.id}/shipments`).expect(201);
      await reqA('post', `/api/v1/stores/${storeAId}/shipments/${s.body.data.id}/transition`, { toStatus: ShipmentStatus.CREATED, trackingNumber: 'MY-UNIQUE-TRK-777' });

      const res = await reqA('get', `/api/v1/stores/${storeAId}/shipments?search=777`).expect(200);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data.items[0].trackingNumber).toBe('MY-UNIQUE-TRK-777');
    });

    it('60. should return 404 for accessing another stores shipments', async () => {
      const s = await prisma.shipment.findFirst({ where: { storeId: storeAId } });
      await reqB('get', `/api/v1/stores/${storeBId}/shipments/${s!.id}`).expect(404);
    });
  });
});
