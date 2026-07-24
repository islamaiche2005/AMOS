import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PostingRule } from '@prisma/client';

export interface RuleMapping {
  accountCode: string;
  action: 'DEBIT' | 'CREDIT';
  amountSource: string; // e.g. 'total', 'tax', 'shipping'
}

@Injectable()
export class PostingRuleEngineService {
  private readonly logger = new Logger(PostingRuleEngineService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getRule(tenantId: string, code: string): Promise<PostingRule> {
    const rule = await this.prisma.postingRule.findFirst({
      where: {
        code,
        OR: [
          { tenantId },
          { tenantId: null }
        ],
        isActive: true
      },
      orderBy: { tenantId: 'desc' } // tenant-specific rules override global ones (null)
    });

    if (!rule) {
      throw new NotFoundException(`Posting rule for ${code} not found.`);
    }

    return rule;
  }

  async seedDefaultRules(tenantId: string) {
    this.logger.log(`Seeding default Posting Rules for tenant ${tenantId}`);

    const rules = [
      {
        code: 'ORDER_DELIVERED',
        name: 'Order Delivered',
        description: 'Recognize revenue and COGS when an order is delivered.',
        mapping: [
          { accountCode: '1300', action: 'DEBIT', amountSource: 'total' }, // Accounts Receivable
          { accountCode: '4100', action: 'CREDIT', amountSource: 'subtotal' }, // Sales Revenue
          { accountCode: '4200', action: 'CREDIT', amountSource: 'shippingCost' }, // Shipping Revenue
          { accountCode: '2200', action: 'CREDIT', amountSource: 'tax' }, // Tax Payable
          { accountCode: '5100', action: 'DEBIT', amountSource: 'cogs' }, // COGS
          { accountCode: '1400', action: 'CREDIT', amountSource: 'cogs' }, // Inventory
        ]
      },
      {
        code: 'MARKETING_SPEND',
        name: 'Marketing Spend Imported',
        description: 'Accrue advertising expenses.',
        mapping: [
          { accountCode: '5200', action: 'DEBIT', amountSource: 'spend' }, // Advertising Expense
          { accountCode: '2100', action: 'CREDIT', amountSource: 'spend' }, // Accounts Payable
        ]
      }
    ];

    for (const r of rules) {
      await this.prisma.postingRule.upsert({
        where: { code: r.code },
        update: {},
        create: {
          tenantId,
          code: r.code,
          name: r.name,
          description: r.description,
          mapping: r.mapping,
        }
      });
    }
  }
}
