import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupTestApp } from './helpers/app.helper';
import { clearDatabase } from './helpers/database.helper';
import { createTestAuthContext, getAuthHeaders, TestAuthContext } from './helpers/auth.helper';
import { ChartOfAccountsService } from '../src/modules/finance/services/chart-of-accounts.service';
import { PeriodManagementService } from '../src/modules/finance/services/period-management.service';
import { AccountingEventDispatcher } from '../src/modules/finance/services/accounting-event-dispatcher.service';
import { PostingRuleEngineService } from '../src/modules/finance/services/posting-rule-engine.service';
import { DocumentReferenceType } from '@prisma/client';

describe('FinanceModule (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  let tenantId: string;
  let userId: string;
  let authContext: TestAuthContext;
  let headers: any;
  
  let coaService: ChartOfAccountsService;
  let periodService: PeriodManagementService;
  let dispatcher: AccountingEventDispatcher;
  let rulesEngine: PostingRuleEngineService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = await setupTestApp(moduleFixture);
    prisma = app.get<PrismaService>(PrismaService);
    
    coaService = app.get(ChartOfAccountsService);
    periodService = app.get(PeriodManagementService);
    dispatcher = app.get(AccountingEventDispatcher);
    rulesEngine = app.get(PostingRuleEngineService);

    await app.init();
    
    await clearDatabase(prisma);

    // Setup test tenant and user with full finance permissions
    authContext = await createTestAuthContext(app, prisma);
    
    tenantId = authContext.tenantId;
    userId = authContext.userId;
    headers = getAuthHeaders(authContext);
  });

  afterAll(async () => {
    await clearDatabase(prisma);
    await app.close();
  });

  describe('Chart of Accounts & Periods', () => {
    it('should seed default chart of accounts', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/finance/accounts/seed')
        .set(headers)
        .expect(201);
        
      expect(response.body.data.success).toBe(true);
      
      const accounts = await prisma.financialAccount.findMany({ where: { tenantId } });
      expect(accounts.length).toBeGreaterThan(10); // Check that we seeded multiple accounts
    });
    
    it('should retrieve account hierarchy', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/finance/accounts')
        .set(headers)
        .expect(200);
        
      expect(Array.isArray(response.body.data)).toBe(true);
      // Ensure Assets has children
      const assets = response.body.data.find((a: any) => a.code === '1000');
      expect(assets.children.length).toBeGreaterThan(0);
    });

    it('should create a fiscal year and generate periods', async () => {
      const year = new Date().getFullYear();
      const start = new Date(`${year}-01-01`);
      const end = new Date(`${year}-12-31`);
      
      const fy = await periodService.createFiscalYear(tenantId, `FY-${year}`, start, end);
      expect(fy.name).toBe(`FY-${year}`);
      
      const periods = await periodService.generatePeriodsForFiscalYear(tenantId, fy.id);
      expect(periods.length).toBe(12);
    });
  });

  describe('Ledger Engine', () => {
    let accounts: any;
    
    beforeAll(async () => {
      accounts = await request(app.getHttpServer())
        .get('/api/v1/finance/accounts')
        .set(headers);
    });

    it('should reject an unbalanced journal entry', async () => {
      const allAccs = await prisma.financialAccount.findMany({ where: { tenantId } });
      const cash = allAccs.find(a => a.code === '1100');
      const rev = allAccs.find(a => a.code === '4100');

      const entry = {
        date: new Date(),
        description: 'Test Unbalanced',
        lines: [
          { accountId: cash!.id, debit: 100, credit: 0 },
          { accountId: rev!.id, debit: 0, credit: 50 }, // Credits do not equal debits
        ]
      };

      await request(app.getHttpServer())
        .post('/api/v1/finance/ledger/journal-entries')
        .set(headers)
        .send(entry)
        .expect(400); // Bad Request expected
    });

    it('should successfully post a balanced manual journal entry', async () => {
      const allAccs = await prisma.financialAccount.findMany({ where: { tenantId } });
      const cash = allAccs.find(a => a.code === '1100');
      const rev = allAccs.find(a => a.code === '4100');

      const entry = {
        date: new Date(),
        description: 'Test Balanced',
        lines: [
          { accountId: cash!.id, debit: 1000, credit: 0 },
          { accountId: rev!.id, debit: 0, credit: 1000 },
        ]
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/finance/ledger/journal-entries')
        .set(headers)
        .send(entry)
        .expect(201);
        
      expect(response.body.data.journalNumber).toMatch(/^JV-\d{4}-\d{6}$/); // JV-YYYY-XXXXXX format
      
      // Verify balances were updated
      const updatedCash = await prisma.financialAccount.findUnique({ where: { id: cash!.id } });
      expect(updatedCash!.balance.toNumber()).toBeGreaterThanOrEqual(1000);
    });
  });

  describe('Accounting Event Dispatcher', () => {
    it('should automatically post a journal when an order is delivered', async () => {
      // 1. Seed rules
      await rulesEngine.seedDefaultRules(tenantId);
      
      // 2. Dispatch event
      const payload = {
        total: 10000,
        subtotal: 8000,
        shippingCost: 1000,
        tax: 1000,
        cogs: 4000
      };
      
      const entry = await dispatcher.dispatchEvent(
        tenantId,
        'ORDER_DELIVERED',
        new Date(),
        DocumentReferenceType.ORDER,
        'mock-order-id',
        'ORD-1234',
        payload,
        'Order Delivered Auto-post'
      );
      
      expect(entry).toBeDefined();
      expect(entry!.journalNumber).toBeDefined();
      expect(entry!.lines.length).toBeGreaterThan(0);
      
      // Verify Trial Balance balances
      const tb = await request(app.getHttpServer())
        .get('/api/v1/finance/reports/trial-balance')
        .set(headers)
        .expect(200);
        
      expect(tb.body.data.isBalanced).toBe(true);
      
      // Verify P&L reflects the transaction
      const today = new Date().toISOString().split('T')[0];
      const pnl = await request(app.getHttpServer())
        .get(`/api/v1/finance/reports/profit-and-loss?startDate=${today}&endDate=${today}`)
        .set(headers)
        .expect(200);
        
      expect(pnl.body.data.totalRevenue).toBe(10000); // 1000 (manual) + 8000 subtotal + 1000 shipping
      expect(pnl.body.data.totalExpenses).toBe(4000); // 4000 COGS
      expect(pnl.body.data.netProfit).toBe(6000); // 10000 - 4000
    });
  });
});
