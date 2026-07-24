import { Module } from '@nestjs/common';
import { ConnectorRegistry } from './registries/connector.registry';
import { CredentialManager } from './services/credential-manager.service';
import { RateLimitManager } from './services/rate-limit-manager.service';
import { WebhookManager } from './services/webhook-manager.service';
import { HealthMonitorService } from './services/health-monitor.service';
import { ProfitEngineService } from './services/profit-engine.service';
import { SyncEngineService } from './services/sync-engine.service';
import { MetaConnector } from './providers/meta.connector';
import { IntegrationsController } from './controllers/integrations.controller';
import { ExecutiveDashboardController } from './controllers/executive-dashboard.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [IntegrationsController, ExecutiveDashboardController],
  providers: [
    ConnectorRegistry,
    CredentialManager,
    RateLimitManager,
    WebhookManager,
    HealthMonitorService,
    ProfitEngineService,
    SyncEngineService,
    MetaConnector,
    {
      provide: 'INIT_CONNECTORS',
      useFactory: (registry: ConnectorRegistry, meta: MetaConnector) => {
        registry.register(meta);
      },
      inject: [ConnectorRegistry, MetaConnector],
    }
  ],
  exports: [
    ConnectorRegistry,
    CredentialManager,
    RateLimitManager,
    WebhookManager,
    ProfitEngineService,
    SyncEngineService,
  ],
})
export class IntegrationsModule {}
