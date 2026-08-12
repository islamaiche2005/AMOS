import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { NotificationsService } from './services/notifications.service';
import { EventBusService } from './services/event-bus.service';
import { TemplateEngineService } from './services/template-engine.service';
import { NotificationProcessor } from './processors/notification.processor';
import { ProviderRegistryService } from './channels/provider-registry.service';
import { EmailChannel } from './channels/email.channel';
import { WebhookChannel } from './channels/webhook.channel';
import { InAppChannel } from './channels/in-app.channel';
import { TelegramChannel } from './channels/telegram.channel';
import { AuditModule } from '../audit/audit.module';
import { NotificationTemplatesController } from './controllers/notification-templates.controller';
import { WebhookEndpointsController } from './controllers/webhook-endpoints.controller';
import { NotificationPreferencesController } from './controllers/notification-preferences.controller';
import { NotificationsController } from './controllers/notifications.controller';
import { EventLogsController } from './controllers/event-logs.controller';
import { NotificationTemplatesService } from './services/notification-templates.service';
import { WebhookEndpointsService } from './services/webhook-endpoints.service';
import { NotificationPreferencesService } from './services/notification-preferences.service';
import { EventLogsService } from './services/event-logs.service';
import { OutboundUrlPolicyService } from '../../common/security/outbound-url-policy.service';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'notifications',
    }),
    AuditModule,
  ],
  controllers: [
    NotificationTemplatesController,
    WebhookEndpointsController,
    NotificationPreferencesController,
    NotificationsController,
    EventLogsController,
  ],
  providers: [
    NotificationsService,
    EventBusService,
    TemplateEngineService,
    NotificationProcessor,
    ProviderRegistryService,
    EmailChannel,
    WebhookChannel,
    InAppChannel,
    TelegramChannel,
    NotificationTemplatesService,
    WebhookEndpointsService,
    NotificationPreferencesService,
    EventLogsService,
    OutboundUrlPolicyService,
  ],
  exports: [NotificationsService, TemplateEngineService, NotificationTemplatesService],
})
export class NotificationsModule {}
