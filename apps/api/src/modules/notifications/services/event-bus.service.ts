import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../../prisma/prisma.service';
import { BaseEvent } from '../events/base.event';
import { NotificationsService } from './notifications.service';
import { TemplateEngineService } from './template-engine.service';
import { NotificationChannel } from '@prisma/client';

@Injectable()
export class EventBusService {
  private readonly logger = new Logger(EventBusService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly templateEngine: TemplateEngineService,
  ) {}

  @OnEvent('**')
  async handleAllEvents(event: BaseEvent) {
    if (!event || !event.eventName || !event.eventId) return; // Ignore internal NestJS events that aren't BaseEvent

    this.logger.log(`Received event: ${event.eventName} from ${event.source}`);

    try {
      // 1. Log to EventLog
      const eventLog = await this.prisma.eventLog.create({
        data: {
          id: event.eventId,
          tenantId: event.tenantId,
          eventName: event.eventName,
          eventVersion: event.eventVersion,
          source: event.source,
          payload: event.payload || {},
          metadata: event.metadata || {},
        },
      });

      // 2. Dispatch to matching Webhook Endpoints
      const endpoints = await this.prisma.webhookEndpoint.findMany({
        where: { tenantId: event.tenantId, isActive: true, deletedAt: null },
      });

      for (const endpoint of endpoints) {
        let subscribedEvents: string[] = [];
        try {
          if (Array.isArray(endpoint.events)) {
            subscribedEvents = endpoint.events as string[];
          } else if (typeof endpoint.events === 'string') {
            subscribedEvents = JSON.parse(endpoint.events);
          }
        } catch(e) {}

        if (subscribedEvents.includes(event.eventName) || subscribedEvents.includes('*')) {
          await this.notificationsService.processEventForWebhook(
            event.tenantId,
            endpoint.id,
            eventLog.id,
            event.payload,
            `${eventLog.id}-wh-${endpoint.id}`,
          );
        }
      }

      // 3. Dispatch via Templates (Email/In-App/Telegram)
      const templates = await this.prisma.notificationTemplate.findMany({
        where: { tenantId: event.tenantId, code: event.eventName, isActive: true, deletedAt: null },
      });

      for (const template of templates) {
        const targetUserId = event.payload?.userId || event.payload?.customerId;
        
        if (targetUserId) {
          const subject = this.templateEngine.render(template.subject || '', event.payload);
          const body = this.templateEngine.render(template.body || template.html || '', event.payload);

          await this.notificationsService.processEventForUser(
            event.tenantId,
            targetUserId,
            template.channel,
            eventLog.id,
            subject,
            body,
            `${eventLog.id}-tpl-${template.id}`,
          );
        }
      }
    } catch (err) {
      const error = err as Error;
      this.logger.error(`Error processing event ${event.eventName}: ${error.message}`);
    }
  }
}
