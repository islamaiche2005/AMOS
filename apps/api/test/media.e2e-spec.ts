import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';
import * as path from 'path';
import * as fs from 'fs';

describe('Media API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authA: TestAuthContext;
  let uploadedMediaId: string;

  const reqA = (method: 'get' | 'post' | 'put' | 'delete', url: string) => {
    const req = request(app.getHttpServer())[method](url);
    const headers = getAuthHeaders(authA);
    for (const [key, value] of Object.entries(headers)) {
      req.set(key, value as string);
    }
    return req;
  };

  const validImageBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const invalidFileBuffer = Buffer.from('Hello world this is a text file');
  const largeBuffer = Buffer.alloc(11 * 1024 * 1024, 'a'); // 11MB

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
      userEmail: 'media-usera@example.com'
    });

    // Create temp files
    fs.writeFileSync(path.join(__dirname, 'test.png'), validImageBuffer);
    fs.writeFileSync(path.join(__dirname, 'test.txt'), invalidFileBuffer);
    fs.writeFileSync(path.join(__dirname, 'large.png'), largeBuffer);
  });

  afterAll(async () => {
    // Cleanup temp files
    try {
      fs.unlinkSync(path.join(__dirname, 'test.png'));
      fs.unlinkSync(path.join(__dirname, 'test.txt'));
      fs.unlinkSync(path.join(__dirname, 'large.png'));
    } catch (_e) {}

    if (prisma) await prisma.$disconnect();
    if (app) await app.close();
  });

  describe('POST /api/v1/media/upload', () => {
    it('should upload a valid image', async () => {
      const headers = getAuthHeaders(authA);
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        .set('Cookie', headers.Cookie)
        .set('x-csrf-token', headers['x-csrf-token'])
        .set('x-tenant-id', headers['x-tenant-id'])
        .attach('file', path.join(__dirname, 'test.png'));
        
      expect(res.status).toBe(HttpStatus.CREATED);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.path).toContain('original.webp');
      expect(res.body.data.variants.length).toBeGreaterThan(0);
      expect(res.body.data.mimeType).toBe('image/webp');
      expect(res.body.data.width).toBe(1);
      expect(res.body.data.height).toBe(1);
      
      uploadedMediaId = res.body.data.id;
    });

    it('should return 401 Unauthorized if no token is provided', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        // No cookies
        .set('x-tenant-id', authA.tenantId);
        
      expect(res.status).toBe(HttpStatus.UNAUTHORIZED);
    });

    it('should return 400 Bad Request if no file is uploaded', async () => {
      const headers = getAuthHeaders(authA);
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        .set('Cookie', headers.Cookie)
        .set('x-csrf-token', headers['x-csrf-token'])
        .set('x-tenant-id', headers['x-tenant-id']);
        
      expect(res.status).toBe(HttpStatus.BAD_REQUEST);
    });

    it('should return 415 Unsupported Media Type for non-image files', async () => {
      const headers = getAuthHeaders(authA);
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        .set('Cookie', headers.Cookie)
        .set('x-csrf-token', headers['x-csrf-token'])
        .set('x-tenant-id', headers['x-tenant-id'])
        .attach('file', path.join(__dirname, 'test.txt'));
        
      expect(res.status).toBe(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    });

    it('should return 413 Payload Too Large for files over 10MB', async () => {
      const headers = getAuthHeaders(authA);
      const res = await request(app.getHttpServer())
        .post('/api/v1/media/upload')
        .set('Cookie', headers.Cookie)
        .set('x-csrf-token', headers['x-csrf-token'])
        .set('x-tenant-id', headers['x-tenant-id'])
        .attach('file', path.join(__dirname, 'large.png'));
        
      expect(res.status).toBe(HttpStatus.PAYLOAD_TOO_LARGE);
    });
  });

  describe('GET /api/v1/media', () => {
    it('should return a paginated list of media files', async () => {
      const res = await reqA('get', '/api/v1/media?take=5');
        
      expect(res.status).toBe(HttpStatus.OK);
      expect(res.body.data.data).toBeInstanceOf(Array);
      expect(res.body.data.total).toBeGreaterThanOrEqual(1);
      expect(res.body.data.data[0].id).toBeDefined();
    });

    it('should filter by search filename', async () => {
      const res = await reqA('get', '/api/v1/media?search=test');
        
      expect(res.status).toBe(HttpStatus.OK);
      expect(res.body.data.data.some((m: any) => m.originalName.includes('test'))).toBeTruthy();
    });
  });

  describe('GET /api/v1/media/:id', () => {
    it('should return complete media details by ID', async () => {
      const res = await reqA('get', `/api/v1/media/${uploadedMediaId}`);
        
      expect(res.status).toBe(HttpStatus.OK);
      expect(res.body.data.id).toBe(uploadedMediaId);
      expect(res.body.data.variants).toBeDefined();
    });

    it('should return 404 for invalid ID', async () => {
      const res = await reqA('get', '/api/v1/media/00000000-0000-0000-0000-000000000000');
        
      expect(res.status).toBe(HttpStatus.NOT_FOUND);
    });
  });

  describe('DELETE /api/v1/media/:id', () => {
    it('should reject deletion if media is referenced by a Product', async () => {
      const product = await prisma.product.create({
        data: {
          name: 'Test Product',
          slug: 'test-product',
          tenantId: authA.tenantId,
          storeId: authA.storeId,
          featuredMediaId: uploadedMediaId,
          visibility: 'DRAFT',
        }
      });

      const res = await reqA('delete', `/api/v1/media/${uploadedMediaId}`);
        
      expect(res.status).toBe(HttpStatus.BAD_REQUEST);

      // Clean up product so we can delete the media normally
      await prisma.product.delete({ where: { id: product.id } });
    });

    it('should successfully delete a media file', async () => {
      const res = await reqA('delete', `/api/v1/media/${uploadedMediaId}`);
        
      expect(res.status).toBe(HttpStatus.NO_CONTENT);

      // Verify it's deleted
      const getRes = await reqA('get', `/api/v1/media/${uploadedMediaId}`);
        
      expect(getRes.status).toBe(HttpStatus.NOT_FOUND);
    });
  });
});
