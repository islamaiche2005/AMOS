import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { hash } from 'bcrypt';
import { clearDatabase } from './helpers/database.helper';

describe('Product Media API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantAId: string;
  let userAToken: string;
  let userACsrf: string;
  let productId: string;
  let media1Id: string;
  let media2Id: string;
  let media3Id: string;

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
    
    await clearDatabase(prisma);

    const plan = await prisma.plan.create({
      data: { name: 'Pro Plan', slug: 'pro' },
    });

    const tenantA = await prisma.tenant.create({
      data: { name: 'Tenant A', slug: 'tenant-a' },
    });
    tenantAId = tenantA.id;

    const pwd = await hash('password123', 10);
    const userA = await prisma.user.create({
      data: { email: 'user-a@amos.test', passwordHash: pwd, firstName: 'User', lastName: 'A' },
    });

    const membership = await prisma.tenantMembership.create({
      data: { userId: userA.id, tenantId: tenantAId },
    });

    const role = await prisma.role.create({
      data: { tenantId: tenantAId, name: 'Admin', isSystem: true },
    });

    const perms = [
      'PRODUCTS_CREATE', 'PRODUCTS_VIEW', 'PRODUCTS_EDIT', 'PRODUCTS_DELETE',
    ];

    for (const p of perms) {
      await prisma.rolePermission.create({
        data: { roleId: role.id, permissionId: p },
      });
    }

    await prisma.membershipRole.create({
      data: { membershipId: membership.id, roleId: role.id },
    });

    await prisma.store.create({
      data: { tenantId: tenantAId, name: 'Store A', slug: 'store-a' },
    });

    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'user-a@amos.test', password: 'password123', tenantId: tenantAId });
    userAToken = loginA.headers['set-cookie'].find(c => c.startsWith('amos-access-token')).split(';')[0];
    
    const csrfA = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
    userACsrf = csrfA.body.data.csrfToken;

    // Create a product
    const productRes = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Cookie', [userAToken])
      .set('x-csrf-token', userACsrf)
      .send({ name: 'Media Product', slug: 'media-product', price: 100 });
    productId = productRes.body.data.id;

    // Create some dummy media records
    const createDummyMedia = async (name: string) => {
      const media = await prisma.media.create({
        data: {
          tenantId: tenantAId,
          filename: name,
          originalName: name,
          mimeType: 'image/jpeg',
          size: 100,
          sha256: name,
          path: `path/to/${name}`,
          storageDriver: 'LOCAL',
          type: 'IMAGE',
          width: 100,
          height: 100,
        }
      });
      return media.id;
    };

    media1Id = await createDummyMedia('1.jpg');
    media2Id = await createDummyMedia('2.jpg');
    media3Id = await createDummyMedia('3.jpg');
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
    if (app) await app.close();
  });

  describe('Product Media Attachments', () => {
    it('should attach existing media to a product', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/products/${productId}/media`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ mediaIds: [media1Id, media2Id] });
      
      expect(res.status).toBe(201);
      expect(res.body.data.success).toBe(true);
      expect(res.body.data.attachedCount).toBe(2);

      // Verify in DB
      const attachments = await prisma.productMedia.findMany({ where: { productId } });
      expect(attachments.length).toBe(2);
    });

    it('should prevent duplicate attachments', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/products/${productId}/media`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ mediaIds: [media1Id, media3Id] });
      
      expect(res.status).toBe(201);
      expect(res.body.data.attachedCount).toBe(1); // only media3Id was new
    });

    it('should reject attaching non-existent media', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/products/${productId}/media`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ mediaIds: ['00000000-0000-0000-0000-000000000000'] });
      
      expect(res.status).toBe(400);
    });

    it('should set featured image', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/products/${productId}/media/featured`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ mediaId: media2Id });
      
      expect(res.status).toBe(200);

      const product = await prisma.product.findUnique({ where: { id: productId } });
      expect(product?.featuredMediaId).toBe(media2Id);
    });

    it('should reject setting unattached media as featured', async () => {
      const mId = await prisma.media.create({
        data: {
          tenantId: tenantAId,
          filename: 'unattached.jpg',
          originalName: 'unattached.jpg',
          mimeType: 'image/jpeg',
          size: 100,
          sha256: 'unattached',
          path: 'path',
          storageDriver: 'LOCAL',
          type: 'IMAGE',
          width: 100,
          height: 100,
        }
      });
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/products/${productId}/media/featured`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ mediaId: mId.id });
      
      expect(res.status).toBe(400);
    });

    it('should reorder gallery images', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/products/${productId}/media/order`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf)
        .send({ mediaIds: [media3Id, media1Id, media2Id] });
      
      expect(res.status).toBe(200);

      const m3 = await prisma.productMedia.findUnique({ where: { productId_mediaId: { productId, mediaId: media3Id } } });
      expect(m3?.position).toBe(0);

      const m1 = await prisma.productMedia.findUnique({ where: { productId_mediaId: { productId, mediaId: media1Id } } });
      expect(m1?.position).toBe(1);
    });

    it('should detach media and unset featured image if detached', async () => {
      // media2Id is currently featured
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/products/${productId}/media/${media2Id}`)
        .set('Cookie', [userAToken])
        .set('x-csrf-token', userACsrf);
      
      expect(res.status).toBe(200);

      const attachments = await prisma.productMedia.findMany({ where: { productId, mediaId: media2Id } });
      expect(attachments.length).toBe(0);

      const product = await prisma.product.findUnique({ where: { id: productId } });
      expect(product?.featuredMediaId).toBeNull();
    });
  });
});
