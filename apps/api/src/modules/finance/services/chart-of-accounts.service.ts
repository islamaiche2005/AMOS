import { Injectable, Logger, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { FinancialAccount, AccountType } from '@prisma/client';

@Injectable()
export class ChartOfAccountsService {
  private readonly logger = new Logger(ChartOfAccountsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createAccount(tenantId: string, data: {
    name: string;
    code: string;
    type: AccountType;
    description?: string;
    currency?: string;
    parentId?: string;
    isSystem?: boolean;
  }): Promise<FinancialAccount> {
    const existing = await this.prisma.financialAccount.findUnique({
      where: {
        tenantId_code: { tenantId, code: data.code }
      }
    });

    if (existing) {
      throw new ConflictException(`Account with code ${data.code} already exists.`);
    }

    return this.prisma.financialAccount.create({
      data: {
        tenantId,
        ...data,
      }
    });
  }

  async getAccountHierarchy(tenantId: string): Promise<any[]> {
    const allAccounts = await this.prisma.financialAccount.findMany({
      where: { tenantId },
      orderBy: { code: 'asc' }
    });

    const accountMap = new Map();
    allAccounts.forEach(acc => accountMap.set(acc.id, { ...acc, children: [] }));

    const rootAccounts: any[] = [];
    allAccounts.forEach(acc => {
      if (acc.parentId) {
        const parent = accountMap.get(acc.parentId);
        if (parent) {
          parent.children.push(accountMap.get(acc.id));
        }
      } else {
        rootAccounts.push(accountMap.get(acc.id));
      }
    });

    return rootAccounts;
  }

  async seedDefaultChartOfAccounts(tenantId: string): Promise<void> {
    this.logger.log(`Seeding default Chart of Accounts for tenant ${tenantId}`);

    // Assets
    const assetsRoot = await this.createAccount(tenantId, { name: 'Assets', code: '1000', type: AccountType.ASSET, isSystem: true });
    await this.createAccount(tenantId, { name: 'Cash', code: '1100', type: AccountType.ASSET, parentId: assetsRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Bank (Checking)', code: '1200', type: AccountType.ASSET, parentId: assetsRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Accounts Receivable', code: '1300', type: AccountType.ASSET, parentId: assetsRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Inventory', code: '1400', type: AccountType.ASSET, parentId: assetsRoot.id, isSystem: true });

    // Liabilities
    const liabilitiesRoot = await this.createAccount(tenantId, { name: 'Liabilities', code: '2000', type: AccountType.LIABILITY, isSystem: true });
    await this.createAccount(tenantId, { name: 'Accounts Payable', code: '2100', type: AccountType.LIABILITY, parentId: liabilitiesRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Tax Payable', code: '2200', type: AccountType.LIABILITY, parentId: liabilitiesRoot.id, isSystem: true });

    // Equity
    const equityRoot = await this.createAccount(tenantId, { name: 'Equity', code: '3000', type: AccountType.EQUITY, isSystem: true });
    await this.createAccount(tenantId, { name: 'Retained Earnings', code: '3100', type: AccountType.EQUITY, parentId: equityRoot.id, isSystem: true });

    // Revenue
    const revenueRoot = await this.createAccount(tenantId, { name: 'Revenue', code: '4000', type: AccountType.REVENUE, isSystem: true });
    await this.createAccount(tenantId, { name: 'Sales Revenue', code: '4100', type: AccountType.REVENUE, parentId: revenueRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Shipping Revenue', code: '4200', type: AccountType.REVENUE, parentId: revenueRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Sales Returns (Contra)', code: '4300', type: AccountType.REVENUE, parentId: revenueRoot.id, isSystem: true });

    // Expenses
    const expensesRoot = await this.createAccount(tenantId, { name: 'Expenses', code: '5000', type: AccountType.EXPENSE, isSystem: true });
    await this.createAccount(tenantId, { name: 'Cost of Goods Sold (COGS)', code: '5100', type: AccountType.EXPENSE, parentId: expensesRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Advertising Expense', code: '5200', type: AccountType.EXPENSE, parentId: expensesRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Shipping Expense', code: '5300', type: AccountType.EXPENSE, parentId: expensesRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Packaging Expense', code: '5400', type: AccountType.EXPENSE, parentId: expensesRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'Confirmation Expense', code: '5500', type: AccountType.EXPENSE, parentId: expensesRoot.id, isSystem: true });
    await this.createAccount(tenantId, { name: 'General & Administrative', code: '5600', type: AccountType.EXPENSE, parentId: expensesRoot.id, isSystem: true });
  }

  async getAccountByCode(tenantId: string, code: string): Promise<FinancialAccount> {
    const acc = await this.prisma.financialAccount.findUnique({
      where: { tenantId_code: { tenantId, code } }
    });
    if (!acc) throw new ConflictException(`System account ${code} missing.`);
    return acc;
  }
}
