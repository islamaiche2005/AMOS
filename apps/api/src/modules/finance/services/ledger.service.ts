import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PeriodManagementService } from './period-management.service';
import { ExchangeRateService } from './exchange-rate.service';
import { JournalStatus, DocumentReferenceType, AccountType, Prisma } from '@prisma/client';

export interface CreateJournalEntryDto {
  date: Date;
  description?: string;
  status?: JournalStatus;
  referenceType?: DocumentReferenceType;
  referenceId?: string;
  referenceNumber?: string;
  sourceCurrency?: string;
  lines: {
    accountId: string;
    debit: Prisma.Decimal | number;
    credit: Prisma.Decimal | number;
    description?: string;
    costCenterId?: string;
  }[];
}

@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly periodService: PeriodManagementService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  /**
   * Posts a fully balanced double-entry journal securely.
   */
  async postJournalEntry(tenantId: string, data: CreateJournalEntryDto, createdBy?: string) {
    const { date, lines, sourceCurrency = 'DZD' } = data;

    // 1. Ensure period is open
    await this.periodService.getOpenPeriodForDate(tenantId, date);

    // 2. Validate debits equal credits
    let totalDebits = new Prisma.Decimal(0);
    let totalCredits = new Prisma.Decimal(0);

    for (const line of lines) {
      totalDebits = totalDebits.plus(line.debit);
      totalCredits = totalCredits.plus(line.credit);
    }

    if (!totalDebits.equals(totalCredits)) {
      throw new BadRequestException(`Journal is unbalanced. Debits: ${totalDebits.toString()}, Credits: ${totalCredits.toString()}`);
    }
    
    if (totalDebits.equals(0)) {
       throw new BadRequestException('Journal entry cannot be empty (0 amounts).');
    }

    // 3. Get Base Currency and Exchange Rate
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { baseCurrency: true } });
    if (!tenant) throw new BadRequestException('Tenant not found');
    const baseCurrency = tenant.baseCurrency || 'DZD';
    
    const exchangeRate = await this.exchangeRateService.getRate(tenantId, sourceCurrency, baseCurrency, date);

    // 4. Execute ACID Transaction
    return this.prisma.$transaction(async (tx) => {
      // 4a. Generate sequential JV number
      // In production, an atomic counter table is preferred to avoid gaps/locks, but for this architecture we can count or use a sequence.
      // We will format it like JV-2026-000001
      const year = date.getFullYear();
      const count = await tx.journalEntry.count({
        where: { tenantId, date: { gte: new Date(`${year}-01-01`), lt: new Date(`${year + 1}-01-01`) } }
      });
      const seq = (count + 1).toString().padStart(6, '0');
      const journalNumber = `JV-${year}-${seq}`;

      // 4b. Create Journal Entry
      const entry = await tx.journalEntry.create({
        data: {
          tenantId,
          journalNumber,
          date,
          description: data.description,
          status: data.status || JournalStatus.POSTED,
          referenceType: data.referenceType || DocumentReferenceType.UNKNOWN,
          referenceId: data.referenceId,
          referenceNumber: data.referenceNumber,
          sourceCurrency,
          baseCurrency,
          exchangeRate,
          createdBy,
          lines: {
            create: lines.map(l => ({
              tenantId,
              accountId: l.accountId,
              debit: l.debit,
              credit: l.credit,
              description: l.description,
              costCenterId: l.costCenterId,
            }))
          }
        },
        include: { lines: true }
      });

      // 4c. Increment Running Balances (if POSTED)
      if (entry.status === JournalStatus.POSTED) {
        for (const line of entry.lines) {
          const account = await tx.financialAccount.findUnique({ where: { id: line.accountId } });
          if (!account) throw new BadRequestException(`Account ${line.accountId} not found.`);

          const debit = new Prisma.Decimal(line.debit);
          const credit = new Prisma.Decimal(line.credit);
          
          let balanceChange = new Prisma.Decimal(0);

          // Normal balances:
          // Assets & Expenses increase with Debits
          // Liabilities, Equity & Revenue increase with Credits
          if (account.type === AccountType.ASSET || account.type === AccountType.EXPENSE) {
            balanceChange = debit.minus(credit);
          } else {
            balanceChange = credit.minus(debit);
          }

          // Apply exchange rate to normalize balance to Base Currency
          const normalizedChange = balanceChange.mul(exchangeRate);

          if (!normalizedChange.equals(0)) {
            await tx.financialAccount.update({
              where: { id: line.accountId },
              data: { balance: { increment: normalizedChange } }
            });
          }
        }
      }

      return entry;
    });
  }
}
