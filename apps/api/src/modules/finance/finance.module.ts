import { Module } from '@nestjs/common';
import { ChartOfAccountsService } from './services/chart-of-accounts.service';
import { PeriodManagementService } from './services/period-management.service';
import { ExchangeRateService } from './services/exchange-rate.service';
import { LedgerService } from './services/ledger.service';
import { PostingRuleEngineService } from './services/posting-rule-engine.service';
import { AccountingEventDispatcher } from './services/accounting-event-dispatcher.service';
import { AccountsController } from './controllers/accounts.controller';
import { LedgerController } from './controllers/ledger.controller';
import { ReportsController } from './controllers/reports.controller';
import { ShippingEventListener } from './listeners/shipping-event.listener';
import { FinanceMvpController } from './controllers/finance-mvp.controller';
import { FinanceMvpService } from './services/finance-mvp.service';

@Module({
  imports: [],
  controllers: [
    AccountsController,
    LedgerController,
    ReportsController,
    FinanceMvpController,
  ],
  providers: [
    ChartOfAccountsService,
    PeriodManagementService,
    ExchangeRateService,
    LedgerService,
    PostingRuleEngineService,
    AccountingEventDispatcher,
    ShippingEventListener,
    FinanceMvpService,
  ],
  exports: [
    ChartOfAccountsService,
    PeriodManagementService,
    ExchangeRateService,
    LedgerService,
    PostingRuleEngineService,
    AccountingEventDispatcher,
    FinanceMvpService,
  ],
})
export class FinanceModule {}
