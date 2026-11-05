import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';

describe('Tenant Isolation & Auth (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let authA: TestAuthContext;
  let authB: TestAuthContext;

  const req = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, auth: TestAuthContext | null = null) => {
    const r = request(app.getHttpServer())[method](url);
    if (auth) {
      const headers = getAuthHeaders(auth);
      for (const [key, value] of Object.entries(headers)) {
        r.set(key, value as string);
      }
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
      userEmail: 'ownerA@amos-test.dz',
    });

    authB = await createTestAuthContext(app, prisma, {
      tenantName: 'Tenant B',
      storeName: 'Store B',
      userEmail: 'ownerB@amos-test.dz',
    });
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
    if (app) await app.close();
  });

  it('1. should reject API calls without HttpOnly access cookie', () => {
    return request(app.getHttpServer())
      .get('/api/v1/users/me')
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it('2. should reject API calls to non-public endpoints without CSRF token', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/stores')
      .set('Cookie', [`${authA.accessToken}`])
      .set('x-tenant-id', authA.tenantId)
      .send({ name: 'Hax Store', slug: 'hax-store' });
      
    expect(res.status).toBe(HttpStatus.FORBIDDEN);
  });

  it('3. should allow POST /auth/login without CSRF token (CsrfExempt)', () => {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'password' })
      .expect(HttpStatus.UNAUTHORIZED); // Unauthorized means CSRF didn't block it
  });

  it('4. User from Tenant A cannot access Store from Tenant B', async () => {
    const res = await req('get', `/api/v1/stores/${authB.storeId}`, authA);
    expect([HttpStatus.NOT_FOUND, HttpStatus.FORBIDDEN]).toContain(res.status);
  });
});
