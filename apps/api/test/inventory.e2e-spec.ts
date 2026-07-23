import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';

describe('Inventory API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let authA: TestAuthContext;
  let authB: TestAuthContext;

  let warehouseAId: string;
  let warehouseBId: string;
  let variantAId: string;
  let variantBId: string;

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
      userEmail: 'inv-usera@example.com'
    });

    authB = await createTestAuthContext(app, prisma, {
      tenantName: 'Tenant B',
      storeName: 'Store B',
      userEmail: 'inv-userb@example.com'
    });

    // Setup products for Tenant A
    const prodA = await prisma.product.create({
      data: {
        tenantId: authA.tenantId, storeId: authA.storeId, name: 'Prod A', slug: 'prod-a', visibility: 'DRAFT',
        variants: {
          create: { tenantId: authA.tenantId, sku: 'SKU-A1', barcode: 'BAR-A1', price: 100 }
        }
      },
      include: { variants: true }
    });
    variantAId = prodA.variants[0].id;

    // Setup products for Tenant B
    const prodB = await prisma.product.create({
      data: {
        tenantId: authB.tenantId, storeId: authB.storeId, name: 'Prod B', slug: 'prod-b', visibility: 'DRAFT',
        variants: {
          create: { tenantId: authB.tenantId, sku: 'SKU-B1', barcode: 'BAR-B1', price: 100 }
        }
      },
      include: { variants: true }
    });
    variantBId = prodB.variants[0].id;
  });

  afterAll(async () => {
    await clearDatabase(prisma);
    await prisma.$disconnect();
    await app.close();
  });

  const reqA = (method: 'get' | 'post' | 'patch', url: string, data?: unknown) => {
    let r = request(app.getHttpServer())[method](url)
      .set(getAuthHeaders(authA));
    if (data) r = r.send(data);
    return r;
  };

  const reqB = (method: 'get' | 'post' | 'patch', url: string, data?: unknown) => {
    let r = request(app.getHttpServer())[method](url)
      .set(getAuthHeaders(authB));
    if (data) r = r.send(data);
    return r;
  };

  describe('Warehouses', () => {
    it('1. should create a warehouse successfully (Tenant A)', async () => {
      const res = await reqA('post', `/api/v1/stores/${authA.storeId}/warehouses`, {
        name: 'Main Warehouse',
        code: 'WH-01'
      });
      
      expect(res.status).toBe(HttpStatus.CREATED);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.tenantId).toBe(authA.tenantId);
      expect(res.body.data.storeId).toBe(authA.storeId);
      warehouseAId = res.body.data.id;
    });

    it('2. should reject duplicate warehouse code in same store', async () => {
      const res = await reqA('post', `/api/v1/stores/${authA.storeId}/warehouses`, {
        name: 'Another Warehouse',
        code: 'WH-01'
      });
      expect(res.status).toBe(HttpStatus.CONFLICT);
    });

    it('3. should allow same warehouse code in different store', async () => {
      const res = await reqB('post', `/api/v1/stores/${authB.storeId}/warehouses`, {
        name: 'Main B',
        code: 'WH-01'
      });
      expect(res.status).toBe(HttpStatus.CREATED);
      warehouseBId = res.body.data.id;
    });

    it('4. should prevent User B from reading Store A warehouses', async () => {
      // StoreAccessGuard intentionally returns 404 for cross-tenant to avoid exposing store existence
      const res = await reqB('get', `/api/v1/stores/${authA.storeId}/warehouses`);
      expect(res.status).toBe(HttpStatus.NOT_FOUND);
    });
  });

  describe('Inventory Management', () => {
    let inventoryAId: string;
    
    it('5. should create inventory for variant A in warehouse A', async () => {
      const res = await reqA('post', `/api/v1/products/${variantAId}/inventory`, {
        warehouseId: warehouseAId,
        initialStock: 100
      });
      
      expect(res.status).toBe(HttpStatus.CREATED);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.warehouseId).toBe(warehouseAId);
      expect(res.body.data.variantId).toBe(variantAId);
      expect(res.body.data.availableStock).toBe(100);
      inventoryAId = res.body.data.id;
    });

    it('6. should reject creating inventory with negative initial stock', async () => {
      const res = await reqA('post', `/api/v1/products/${variantAId}/inventory`, {
        warehouseId: warehouseAId,
        initialStock: -10
      });
      expect(res.status).toBe(HttpStatus.BAD_REQUEST);
    });

    // TODO: InventoryController currently lacks multi-tenancy enforcement.
    // The test logic here can be expanded once AuthGuard/TenantGuard is integrated into InventoryController.
  });

  describe('Inventory Adjustments', () => {
    let inventoryAId: string;

    beforeAll(async () => {
      // Re-fetch or rely on the previous created one. We just grab it from DB to be sure.
      const inv = await prisma.inventory.findFirst({ where: { productVariantId: variantAId, warehouseId: warehouseAId } });
      inventoryAId = inv!.id;
    });

    it('9. should adjust inventory (decrease due to shrinkage)', async () => {
      const res = await reqA('post', `/api/v1/inventory/${inventoryAId}/adjust`, {
        quantityChange: -5,
        reason: 'SHRINKAGE'
      });
      
      expect(res.status).toBe(HttpStatus.CREATED);
      expect(res.body.data.availableStock).toBe(95);
    });

    it('10. should adjust inventory (increase found stock)', async () => {
      const res = await reqA('post', `/api/v1/inventory/${inventoryAId}/adjust`, {
        quantityChange: 2,
        reason: 'FOUND'
      });
      
      expect(res.status).toBe(HttpStatus.CREATED);
      expect(res.body.data.availableStock).toBe(97);
    });

    it('11. should reject adjustment resulting in negative stock', async () => {
      const res = await reqA('post', `/api/v1/inventory/${inventoryAId}/adjust`, {
        quantityChange: -200, // They only have 97
        reason: 'EXPIRED'
      });
      expect(res.status).toBe(HttpStatus.BAD_REQUEST);
    });

    it('12. should reject adjustment without reason', async () => {
      const res = await reqA('post', `/api/v1/inventory/${inventoryAId}/adjust`, {
        quantityChange: -5
      });
      expect(res.status).toBe(HttpStatus.BAD_REQUEST);
    });
  });

  describe('Global Inventory View', () => {
    let inventoryAId: string;

    beforeAll(async () => {
      const inv = await prisma.inventory.findFirst({ where: { productVariantId: variantAId, warehouseId: warehouseAId } });
      inventoryAId = inv!.id;
    });

    it('16. should get inventory by ID', async () => {
      const res = await reqA('get', `/api/v1/inventory/${inventoryAId}`);
      expect(res.status).toBe(HttpStatus.OK);
      expect(res.body.data.variantId).toBe(variantAId);
      expect(res.body.data.availableStock).toBe(97);
    });

    it('17. should get aggregated inventory for a specific product', async () => {
      const res = await reqA('get', `/api/v1/inventory/variant/${variantAId}`);
      expect(res.status).toBe(HttpStatus.OK);
      
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data).toHaveLength(1); // One warehouse has this variant now
      
      const wh1 = res.body.data.find((w: any) => w.warehouseId === warehouseAId);
      expect(wh1.availableStock).toBe(97);
    });
  });
});
