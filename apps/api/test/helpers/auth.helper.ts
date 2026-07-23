import { PrismaService } from '../../src/prisma/prisma.service';
import { hash } from 'bcrypt';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';

export interface TestAuthContext {
  tenantId: string;
  storeId: string;
  userId: string;
  membershipId: string;
  accessToken: string;
  csrfToken: string;
}

export async function createTestAuthContext(
  app: INestApplication,
  prisma: PrismaService,
  options: {
    tenantName?: string;
    storeName?: string;
    userEmail?: string;
  } = {}
): Promise<TestAuthContext> {
  const tenantSlug = (options.tenantName || 'Test Tenant').toLowerCase().replace(/\s+/g, '-');
  const storeSlug = (options.storeName || 'Test Store').toLowerCase().replace(/\s+/g, '-');
  const email = options.userEmail || 'admin@amos.test';

  // 1. Create Plan
  let plan = await prisma.plan.findFirst({ where: { slug: 'pro' } });
  if (!plan) {
    plan = await prisma.plan.create({
      data: { name: 'Pro Plan', slug: 'pro', price: 0 },
    });
  }

  // 2. Create Tenant
  const tenant = await prisma.tenant.create({
    data: { name: options.tenantName || 'Test Tenant', slug: tenantSlug, planId: plan.id },
  });

  // 3. Create Store
  const store = await prisma.store.create({
    data: { tenantId: tenant.id, name: options.storeName || 'Test Store', slug: storeSlug },
  });

  // 4. Create User
  const pwd = await hash('password123', 10);
  const user = await prisma.user.create({
    data: { email, passwordHash: pwd, firstName: 'Test', lastName: 'User' },
  });

  // 5. Create Membership & Role
  const membership = await prisma.tenantMembership.create({
    data: { userId: user.id, tenantId: tenant.id },
  });

  const role = await prisma.role.create({
    data: { tenantId: tenant.id, name: 'Admin', isSystem: true },
  });

  const perms = [
    'ANALYTICS_VIEW', 'STORES_MANAGE', 'SETTINGS_VIEW', 'SETTINGS_MANAGE',
    'INVENTORY_MANAGE', 'INVENTORY_VIEW', 'customer:create', 'customer:read',
    'customer:update', 'customer:delete', 'payment:read', 'payment:capture',
    'payment:refund', 'PRODUCTS_CREATE', 'PRODUCTS_VIEW', 'PRODUCTS_EDIT', 'PRODUCTS_DELETE',
    'ORDERS_VIEW', 'ORDERS_MANAGE'
  ];

  for (const p of perms) {
    let perm = await prisma.permission.findUnique({ where: { id: p } });
    if (!perm) {
      perm = await prisma.permission.create({ data: { id: p, name: p, module: 'TEST' } });
    }
    await prisma.rolePermission.create({
      data: { roleId: role.id, permissionId: perm.id },
    });
  }

  await prisma.membershipRole.create({
    data: { membershipId: membership.id, roleId: role.id },
  });

  // 6. User Store Access
  await prisma.userStoreAccess.create({
    data: { membershipId: membership.id, storeId: store.id },
  });

  // 7. Login to get tokens
  const loginRes = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password: 'password123', tenantId: tenant.id });

  let accessToken = '';
  const cookies = loginRes.headers['set-cookie'] || [];
  const tokenCookie = cookies.find((c: string) => c.startsWith('amos-access-token'));
  if (tokenCookie) {
    accessToken = tokenCookie.split(';')[0];
  }

  const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf');
  const csrfToken = csrfRes.body?.data?.csrfToken || '';

  return {
    tenantId: tenant.id,
    storeId: store.id,
    userId: user.id,
    membershipId: membership.id,
    accessToken,
    csrfToken,
  };
}

export function getAuthHeaders(context: TestAuthContext) {
  return {
    Cookie: `${context.accessToken}; amos-csrf-token=${context.csrfToken}`,
    'x-csrf-token': context.csrfToken,
    'x-tenant-id': context.tenantId,
  };
}
