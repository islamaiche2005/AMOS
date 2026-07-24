import * as crypto from 'crypto';
const cookieParser = require('cookie-parser');
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard } from '../src/common/guards/auth.guard';
import { TenantGuard } from '../src/common/guards/tenant.guard';
import { ProfitEngineService } from '../src/modules/integrations/services/profit-engine.service';

describe('IntegrationsModule (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let profitEngine: ProfitEngineService;
  
  let userToken: string;
  let tenantId: string;
  let testOrderId: string;
  let csrfToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).overrideGuard(AuthGuard)
      .useValue({ canActivate: (context) => {
        const req = context.switchToHttp().getRequest();
        req.user = { id: 'test-user', tenantId: tenantId }; // Will be replaced below
        return true;
      }})
      .overrideGuard(TenantGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    await app.init();

    const tokenPayload = 'testtoken';
    const secret = process.env.JWT_SECRET || 'test-secret';
    const signature = crypto.createHmac('sha256', secret).update(tokenPayload).digest('base64url');
    csrfToken = `${tokenPayload}.${signature}`;


    prisma = app.get<PrismaService>(PrismaService);
    jwtService = app.get<JwtService>(JwtService);
    profitEngine = app.get(ProfitEngineService);

    // Create test tenant and user
    const plan = await prisma.plan.create({
      data: { name: 'E2E Plan Integrations', slug: 'e2e-plan-integrations', price: 0 },
    });
    const tenant = await prisma.tenant.create({
      data: { name: 'E2E Tenant Integrations', slug: 'e2e-tenant-integrations', planId: plan.id },
    });
    tenantId = tenant.id;

    const user = await prisma.user.create({
      data: {
        email: 'integration-e2e@amos.com',
        passwordHash: 'hashed',
        firstName: 'Integration',
        lastName: 'Tester',
        isSuperAdmin: true,
      },
    });

    const membership = await prisma.tenantMembership.create({
      data: {
        userId: user.id,
        tenantId: tenant.id,
      },
    });

    userToken = jwtService.sign({ sub: user.id, email: user.email, tenantId: tenant.id, membershipId: membership.id, isSuperAdmin: true });

    // Seed a store and an order for attribution
    const store = await prisma.store.create({
      data: {
        name: 'E2E Store',
        slug: 'e2e-store-integrations',
        tenantId: tenant.id,
      }
    });

    const order = await prisma.order.create({
      data: {
        orderNumber: 'INT-001',
        tenantId: tenant.id,
        storeId: store.id,
        subtotal: 10000,
        total: 10000,
        status: 'DELIVERED',
        shippingCost: 500,
      }
    });
    testOrderId = order.id;

    // Create attribution linked to the Meta Ad we will sync
    await prisma.orderAttribution.create({
      data: {
        orderId: order.id,
        adId: 'meta_ad_123', // Matches the hardcoded mock in MetaConnector
        campaignName: 'Summer Sale 2026',
        source: 'facebook',
      }
    });

    // Create initial integration connector
    await prisma.integrationConnector.create({
      data: {
        tenantId: tenant.id,
        provider: 'meta',
        status: 'HEALTHY',
      }
    });
  });

  afterAll(async () => {
    // Cleanup
    await prisma.integrationConnector.deleteMany({ where: { tenantId } });
    await prisma.order.deleteMany({ where: { tenantId } });
    await prisma.store.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await prisma.plan.deleteMany({ where: { slug: 'e2e-plan-integrations' } });
    await prisma.user.deleteMany({ where: { email: 'integration-e2e@amos.com' } });
    
    // Cleanup mock marketing data
    await prisma.marketingSpend.deleteMany({ where: { ad: { providerEntityId: 'meta_ad_123' } } });
    await prisma.marketingAd.deleteMany({ where: { providerEntityId: 'meta_ad_123' } });
    await prisma.marketingAdSet.deleteMany({ where: { providerEntityId: 'meta_adset_123' } });
    await prisma.marketingCampaign.deleteMany({ where: { providerEntityId: 'meta_camp_123' } });

    await app.close();
  });

  it('should list available connectors', () => {
    return request(app.getHttpServer())
      .get('/integrations/connectors')
      .set('Cookie', `amos-access-token=${userToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body).toBeInstanceOf(Array);
        expect(res.body.find((c: any) => c.provider === 'meta')).toBeDefined();
      });
  });

  it('should authenticate and save Meta credentials', () => {
    return request(app.getHttpServer())
      .post('/integrations/meta/auth')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `amos-access-token=${userToken}`)
      .send({ accountId: 'act_12345' })
      .expect(201)
      .expect((res) => {
        expect(res.body.accountId).toBe('act_12345');
        expect(res.body.accessToken).toBeDefined();
      });
  });

  it('should trigger a sync job which syncs campaigns and spends', async () => {
    await request(app.getHttpServer())
      .post('/integrations/meta/sync')
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `amos-access-token=${userToken}`)
      .expect(201);
    
    // Wait for the async job to finish
    await new Promise((r) => setTimeout(r, 2000));

    const campaigns = await prisma.marketingCampaign.findMany({ where: { providerEntityId: 'meta_camp_123' }});
    expect(campaigns.length).toBe(1);

    const spends = await prisma.marketingSpend.findMany({ 
      where: { ad: { providerEntityId: 'meta_ad_123' } } 
    });
    expect(spends.length).toBeGreaterThan(0);
    expect(spends[0].spend.toNumber()).toBe(1500); // from mock
  });

  it('should recalculate Real Profit using the ProfitEngineService', async () => {
    // Force a recalculation
    await profitEngine.recalculateOrderProfit(testOrderId, 'system');

    // Fetch the financial ledger
    const financial = await prisma.orderFinancial.findUnique({
      where: { orderId: testOrderId }
    });

    expect(financial).toBeDefined();
    
    // Ad cost should be: 1500 spend / 5 purchases = 300 CPA
    expect(financial!.advertisingCost.toNumber()).toBe(300);
    expect(financial!.shippingCost.toNumber()).toBe(500);
    expect(financial!.confirmationCost.toNumber()).toBe(50);
    
    // Total Revenue 10000.
    // Gross Profit = 10000 - 0 (COGS) - 0 (Discount) = 10000
    // Net Profit = 10000 - 500 (shipping) - 300 (ad cost) - 0 (gateway) - 0 (tax) - 0 (return) - 50 (confirmation) = 9150
    expect(financial!.netProfit.toNumber()).toBe(9150);
    
    // Check Executive Dashboard API
    const res = await request(app.getHttpServer())
      .get('/analytics/executive/today')
      .set('Cookie', `amos-access-token=${userToken}`)
      .expect(200);
      
    expect(res.body.revenue).toBe(10000);
    expect(res.body.netProfit).toBe(9150);
    expect(res.body.adCost).toBe(300);
  });
});
