import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { INotificationChannel, SendNotificationPayload } from './notification-channel.interface';
import { NotificationChannel } from '@prisma/client';
import { ProviderRegistryService } from './provider-registry.service';
import { createHmac } from 'crypto';
import { OutboundUrlPolicyService } from '../../../common/security/outbound-url-policy.service';
import { safePersistedErrorMessage } from '../../../common/security/safe-persisted-error';

@Injectable()
export class WebhookChannel implements INotificationChannel, OnModuleInit {
  private readonly logger = new Logger(WebhookChannel.name);
  
  readonly channelType = NotificationChannel.WEBHOOK;
  readonly providerName = 'internal-webhook';

  constructor(
    private readonly providerRegistry: ProviderRegistryService,
    private readonly urlPolicy: OutboundUrlPolicyService,
  ) {}

  onModuleInit() {
    this.providerRegistry.register(this);
  }

  async send(payload: SendNotificationPayload): Promise<{ success: boolean; providerId?: string; error?: string }> {
    try {
      const safeUrl = this.urlPolicy.assertSafe(payload.to);
      this.logger.log('Sending outbound webhook');
      const secret = payload.data?.secret;
      
      const requestPayload = JSON.stringify({
        event: payload.data?.event,
        payload: payload.data?.eventPayload,
        timestamp: new Date().toISOString(),
      });

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (secret) {
        headers['X-Amos-Signature'] = createHmac('sha256', secret)
          .update(requestPayload)
          .digest('hex');
      }

      // We use native fetch available in Node.js 18+
      const response = await fetch(safeUrl, {
        method: 'POST',
        headers,
        body: requestPayload,
      });

      if (!response.ok) {
         throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }

      return { success: true, providerId: `wh-${Date.now()}` };
    } catch (err) {
      const error = err as Error;
      const safeMessage = safePersistedErrorMessage(error);
      this.logger.error(`Outbound webhook delivery failed: ${safeMessage}`);
      return { success: false, error: safeMessage };
    }
  }
}
