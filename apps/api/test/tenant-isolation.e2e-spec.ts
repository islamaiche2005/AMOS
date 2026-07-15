import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';

describe('Tenant Isolation & Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    
    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });

    
    // Required for cookie checks
    const cookieParser = require('cookie-parser');
    app.use(cookieParser());
    
    await app.init();
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    await prisma.user.deleteMany({ where: { email: 'csrf-test@amos.dz' } });
    await app.close();
  });

  it('1. should reject API calls without HttpOnly access cookie', () => {
    return request(app.getHttpServer())
      .get('/api/v1/users/me')
      .expect(401);
  });

  it('2. should reject API calls to non-public endpoints without CSRF token', async () => {
    const prisma = app.get(PrismaService);
    const jwt = app.get(JwtService);
    
    const user = await prisma.user.create({
      data: {
        email: 'csrf-test@amos.dz',
        passwordHash: 'hash',
        firstName: 'CSRF',
        lastName: 'Test',
      }
    });

    const token = await jwt.signAsync({ sub: user.id, email: user.email });

    return request(app.getHttpServer())
      .post('/api/v1/tenants/current/members')
      .set('Cookie', [`amos-access-token=${token}`])
      .expect(403);
  });

  it('3. should allow POST /auth/login without CSRF token (CsrfExempt)', () => {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'password' })
      .expect(401); // Unauthorized is fine, means CSRF didn't block it
  });

  // Remaining tests require a seeded database with multiple tenants:
  // 4. User from Tenant A cannot access Store from Tenant B
  // 5. Manager cannot invite another Manager (RoleGuard check)
  // 6. Token rotation revokes previous token family
  // 7. switch-tenant issues new token and invalidates old
});
