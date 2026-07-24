import { Injectable, Logger } from '@nestjs/common';
import { ChartOfAccountsService } from './chart-of-accounts.service';
import { LedgerService } from './ledger.service';
import { PostingRuleEngineService, RuleMapping } from './posting-rule-engine.service';
import { JournalStatus, DocumentReferenceType, Prisma } from '@prisma/client';

@Injectable()
export class AccountingEventDispatcher {
  private readonly logger = new Logger(AccountingEventDispatcher.name);

  constructor(
    private readonly coa: ChartOfAccountsService,
    private readonly ledger: LedgerService,
    private readonly rules: PostingRuleEngineService,
  ) {}

  /**
   * Dispatches an event to the ledger using the posting rule engine.
   * `payload` should contain the numeric amounts keyed by `amountSource` strings.
   */
  async dispatchEvent(
    tenantId: string,
    eventCode: string,
    date: Date,
    referenceType: DocumentReferenceType,
    referenceId: string,
    referenceNumber: string,
    payload: Record<string, number>,
    description: string,
    sourceCurrency: string = 'DZD'
  ) {
    this.logger.log(`Dispatching accounting event ${eventCode} for reference ${referenceNumber}`);

    const rule = await this.rules.getRule(tenantId, eventCode);
    const mappings = rule.mapping as unknown as RuleMapping[];

    const lines: any[] = [];

    for (const map of mappings) {
      const amount = payload[map.amountSource];
      if (amount === undefined || amount === null) {
        this.logger.warn(`Missing payload amount for source: ${map.amountSource}`);
        continue;
      }

      if (amount === 0) continue; // Skip zero-dollar lines

      const account = await this.coa.getAccountByCode(tenantId, map.accountCode);

      lines.push({
        accountId: account.id,
        debit: map.action === 'DEBIT' ? new Prisma.Decimal(amount) : new Prisma.Decimal(0),
        credit: map.action === 'CREDIT' ? new Prisma.Decimal(amount) : new Prisma.Decimal(0),
        description: `${rule.name} - ${map.amountSource}`,
      });
    }

    if (lines.length === 0) {
      this.logger.warn(`No valid journal lines generated for event ${eventCode}`);
      return null;
    }

    return this.ledger.postJournalEntry(tenantId, {
      date,
      description,
      status: JournalStatus.POSTED,
      referenceType,
      referenceId,
      referenceNumber,
      sourceCurrency,
      lines,
    }, 'SYSTEM');
  }
}
