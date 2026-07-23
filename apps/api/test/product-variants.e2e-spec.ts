import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';

describe('Product Variants API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let authA: TestAuthContext;
  let authB: TestAuthContext;

  let productAId: string;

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
      userEmail: 'pv-usera@example.com'
    });

    authB = await createTestAuthContext(app, prisma, {
      tenantName: 'Tenant B',
      storeName: 'Store B',
      userEmail: 'pv-userb@example.com'
    });

    // Create a product for Tenant A
    const productRes = await req('post', '/api/v1/products', authA)
      .send({ name: 'Variant Product', slug: 'variant-product', price: 100, visibility: 'PUBLIC', storeId: authA.storeId });
    productAId = productRes.body.data.id;
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
    if (app) await app.close();
  });

  describe('Product Variants API', () => {
    let variantId: string;

    it('1. should create a product variant', async () => {
      const res = await req('post', `/api/v1/products/${productAId}/variants`, authA)
        .send({
          name: 'Red Large',
          sku: 'RED-L-01',
          barcode: '123456789',
          color: 'Red',
          size: 'L',
          priceOverride: 110,
          stockQuantity: 50,
          reservedQuantity: 5,
        });

      expect(res.status).toBe(HttpStatus.CREATED);
      expect(res.body.data.name).toBe('Red Large');
      expect(res.body.data.stockQuantity).toBe(50);
      expect(res.body.data.reservedQuantity).toBe(5);
      variantId = res.body.data.id;

      // Verify DB Inventory was created transparently
      const inv = await prisma.inventory.findFirst({ where: { productVariantId: variantId } });
      expect(inv).not.toBeNull();
      expect(inv?.physicalStock).toBe(50);
      expect(inv?.reservedStock).toBe(5);
    });

    it('2. should reject negative stock', async () => {
      const res = await req('post', `/api/v1/products/${productAId}/variants`, authA)
        .send({
          sku: 'RED-L-02',
          stockQuantity: -10,
          reservedQuantity: 0,
        });

      expect(res.status).toBe(HttpStatus.BAD_REQUEST);
    });

    it('3. should reject reserved exceeding physical stock', async () => {
      const res = await req('post', `/api/v1/products/${productAId}/variants`, authA)
        .send({
          sku: 'RED-L-03',
          stockQuantity: 10,
          reservedQuantity: 15,
        });

      expect(res.status).toBe(HttpStatus.BAD_REQUEST);
    });

    it('4. should reject duplicate SKU in same tenant', async () => {
      const res = await req('post', `/api/v1/products/${productAId}/variants`, authA)
        .send({
          sku: 'RED-L-01', // duplicate
          stockQuantity: 10,
          reservedQuantity: 0,
        });

      expect(res.status).toBe(HttpStatus.CONFLICT);
    });

    it('5. should reject duplicate barcode in same tenant', async () => {
      const res = await req('post', `/api/v1/products/${productAId}/variants`, authA)
        .send({
          sku: 'RED-L-04',
          barcode: '123456789', // duplicate
          stockQuantity: 10,
          reservedQuantity: 0,
        });

      expect(res.status).toBe(HttpStatus.CONFLICT);
    });

    it('6. should allow same SKU/barcode in different tenant', async () => {
      const pB = await req('post', '/api/v1/products', authB)
        .send({ name: 'B Prod', slug: 'b-prod', price: 10, visibility: 'PUBLIC', storeId: authB.storeId });
      
      const res = await req('post', `/api/v1/products/${pB.body.data.id}/variants`, authB)
        .send({
          sku: 'RED-L-01',
          barcode: '123456789',
          stockQuantity: 5,
          reservedQuantity: 0,
        });

      expect(res.status).toBe(HttpStatus.CREATED);
    });

    it('7. should list variants with mapped stock', async () => {
      const res = await req('get', `/api/v1/products/${productAId}/variants`, authA);

      expect(res.status).toBe(HttpStatus.OK);
      expect(res.body.data.length).toBeGreaterThan(0);
      
      const variant = res.body.data.find((v: any) => v.id === variantId);
      expect(variant).toBeDefined();
      expect(variant.stockQuantity).toBe(50);
    });

    it('8. should update variant and inventory', async () => {
      const res = await req('patch', `/api/v1/products/${productAId}/variants/${variantId}`, authA)
        .send({
          stockQuantity: 60,
          reservedQuantity: 10,
          priceOverride: 120,
        });

      expect(res.status).toBe(HttpStatus.OK);
      expect(res.body.data.stockQuantity).toBe(60);
      expect(res.body.data.reservedQuantity).toBe(10);
      expect(res.body.data.priceOverride).toBe('120'); // Decimals serialize to string by default or depending on interceptor
    });

    it('9. should reject update with reserved exceeding physical stock', async () => {
      const res = await req('patch', `/api/v1/products/${productAId}/variants/${variantId}`, authA)
        .send({
          reservedQuantity: 100, // exceeds current 60
        });

      expect(res.status).toBe(HttpStatus.BAD_REQUEST);
    });

    it('10. should prevent Tenant B from modifying Tenant A variant', async () => {
      const res = await req('patch', `/api/v1/products/${productAId}/variants/${variantId}`, authB)
        .send({ stockQuantity: 999 });

      expect(res.status).toBe(HttpStatus.NOT_FOUND);
    });

    it('11. should delete a variant', async () => {
      const res = await req('delete', `/api/v1/products/${productAId}/variants/${variantId}`, authA);

      expect(res.status).toBe(HttpStatus.OK);

      const inv = await prisma.inventory.findFirst({ where: { productVariantId: variantId } });
      expect(inv).toBeNull(); // cascaded
    });
  });
});
