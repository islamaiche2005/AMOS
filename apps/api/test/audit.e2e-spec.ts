import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';
import { Permissions } from '@amos/shared';

describe('AuditController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let authAdmin: TestAuthContext;
  let authNoPerm: TestAuthContext;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = await setupTestApp(moduleFixture);
    prisma = app.get(PrismaService);
    await app.init();
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    
    // Create contexts
    authAdmin = await createTestAuthContext(app, prisma, {
      tenantName: 'Audit Tenant 1',
      storeName: 'Audit Store 1',
      userEmail: 'audit1@test.com',
      permissions: [Permissions.AUDIT_READ]
    });
    
    authNoPerm = await createTestAuthContext(app, prisma, {
      tenantName: 'Audit Tenant 2',
      storeName: 'Audit Store 2',
      userEmail: 'audit2@test.com',
      permissions: [Permissions.PRODUCTS_READ]
    });

    // Seed some audit logs
    await prisma.auditLog.createMany({
      data: [
        {
          tenantId: authAdmin.tenantId,
          userId: authAdmin.userId,
          module: 'Auth',
          action: 'auth.login',
          entityType: 'User',
          entityId: authAdmin.userId,
          ipAddress: '127.0.0.1',
        },
        {
          tenantId: authAdmin.tenantId,
          userId: authAdmin.userId,
          module: 'Stores',
          action: 'stores.create',
          entityType: 'Store',
          entityId: 'store-1',
          ipAddress: '127.0.0.1',
        },
        {
          tenantId: authAdmin.tenantId,
          userId: authAdmin.userId,
          module: 'Products',
          action: 'products.create',
          entityType: 'Product',
          entityId: 'prod-1',
          ipAddress: '127.0.0.1',
        }
      ]
    });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /audit', () => {
    it('should return paginated audit logs', () => {
      return request(app.getHttpServer())
        .get('/api/v1/audit-logs')
        .set(getAuthHeaders(authAdmin))
        .expect(200)
        .expect((res) => {
          expect(res.body.data.data).toBeDefined();
          expect(res.body.data.data.length).toBe(4);
          expect(res.body.data.meta.total).toBe(4);
          expect(res.body.data.meta.page).toBe(1);
        });
    });

    it('should filter by module', () => {
      return request(app.getHttpServer())
        .get('/api/v1/audit-logs?module=Stores')
        .set(getAuthHeaders(authAdmin))
        .expect(200)
        .expect((res) => {
          expect(res.body.data.data.length).toBe(1);
          expect(res.body.data.data[0].module).toBe('Stores');
        });
    });

    it('should filter by action', () => {
      return request(app.getHttpServer())
        .get('/api/v1/audit-logs?action=products.create')
        .set(getAuthHeaders(authAdmin))
        .expect(200)
        .expect((res) => {
          expect(res.body.data.data.length).toBe(1);
          expect(res.body.data.data[0].action).toBe('products.create');
        });
    });

    it('should filter by userId', () => {
      return request(app.getHttpServer())
        .get(`/api/v1/audit-logs?userId=${authAdmin.userId}`)
        .set(getAuthHeaders(authAdmin))
        .expect(200)
        .expect((res) => {
          expect(res.body.data.data.length).toBe(4);
          expect(res.body.data.data[0].userId).toBe(authAdmin.userId);
        });
    });

    it('should paginate correctly', () => {
      return request(app.getHttpServer())
        .get('/api/v1/audit-logs?page=1&limit=2')
        .set(getAuthHeaders(authAdmin))
        .expect(200)
        .expect((res) => {
          expect(res.body.data.data.length).toBe(2);
          expect(res.body.data.meta.total).toBe(4);
          expect(res.body.data.meta.totalPages).toBe(2);
        });
    });

  });
});
