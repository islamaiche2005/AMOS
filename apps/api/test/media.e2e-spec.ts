import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { hash } from 'bcrypt';
import * as path from 'path';
import * as fs from 'fs';

describe('Media API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantAId: string;
  let userAToken: string;
  let userACsrf: string;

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

    const cookieParser = require('cookie-parser');
    app.use(cookieParser());
    
    const { TransformInterceptor } = require('../src/common/interceptors/transform.interceptor');
    const { HttpExceptionFilter } = require('../src/common/filters/http-exception.filter');
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    
    // Cleanup
    await prisma.mediaVariant.deleteMany();
    await prisma.media.deleteMany();
    await prisma.tenantMembership.deleteMany();
    await prisma.user.deleteMany();
    await prisma.tenant.deleteMany();
    await prisma.plan.deleteMany();

    const plan = await prisma.plan.create({
      data: { name: 'Pro Plan', slug: 'pro', price: 0 },
    });

    const tenantA = await prisma.tenant.create({
      data: { name: 'Tenant A', slug: 'tenant-a', planId: plan.id },
    });
    tenantAId = tenantA.id;

    const pwd = await hash('password123', 10);
    const userA = await prisma.user.create({
      data: { email: 'user-a@amos.test', passwordHash: pwd, firstName: 'User', lastName: 'A' },
    });

    await prisma.tenantMembership.create({
      data: { 
        userId: userA.id, 
        tenantId: tenantAId 
      },
    });

    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'user-a@amos.test', password: 'password123', tenantId: tenantAId });
    userAToken = loginA.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0];
    
    const csrfA = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userACsrf = csrfA.body.data.csrfToken;
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
    if (app) await app.close();
    
    // Cleanup temp files
    try {
      fs.unlinkSync(path.join(__dirname, 'test.png'));
      fs.unlinkSync(path.join(__dirname, 'test.txt'));
      fs.unlinkSync(path.join(__dirname, 'large.png'));
    } catch (e) {}
  });

  const validImageBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const invalidFileBuffer = Buffer.from('Hello world this is a text file');
  const largeBuffer = Buffer.alloc(11 * 1024 * 1024, 'a'); // 11MB
  
  beforeAll(() => {
    fs.writeFileSync(path.join(__dirname, 'test.png'), validImageBuffer);
    fs.writeFileSync(path.join(__dirname, 'test.txt'), invalidFileBuffer);
    fs.writeFileSync(path.join(__dirname, 'large.png'), largeBuffer);
  });

  describe('POST /api/v1/media/upload', () => {
    it('should upload a valid image', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .attach('file', path.join(__dirname, 'test.png'));
        
      expect(res.status).toBe(201);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.path).toContain('original.webp');
      expect(res.body.data.variants.length).toBeGreaterThan(0);
      expect(res.body.data.mimeType).toBe('image/webp');
      expect(res.body.data.width).toBe(1);
      expect(res.body.data.height).toBe(1);
    });

    it('should return 401 Unauthorized if no token is provided', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        .set('x-csrf-token', userACsrf);
        
      expect(res.status).toBe(401);
    });

    it('should return 400 Bad Request if no file is uploaded', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf);
        
      expect(res.status).toBe(400);
    });

    it('should return 415 Unsupported Media Type for non-image files', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .attach('file', path.join(__dirname, 'test.txt'));
        
      expect(res.status).toBe(415);
    });

    it('should return 413 Payload Too Large for files over 10MB', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .attach('file', path.join(__dirname, 'large.png'));
        
      expect(res.status).toBe(413);
    });
  });
});
