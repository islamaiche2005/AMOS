import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { INotificationChannel, SendNotificationPayload } from './notification-channel.interface';
import { NotificationChannel } from '@prisma/client';
import { ProviderRegistryService } from './provider-registry.service';

@Injectable()
export class EmailChannel implements INotificationChannel, OnModuleInit {
  private readonly logger = new Logger(EmailChannel.name);
  
  readonly channelType = NotificationChannel.EMAIL;
  readonly providerName = 'internal-email'; // Could be changed to aws-ses, sendgrid later

  constructor(private readonly providerRegistry: ProviderRegistryService) {}

  onModuleInit() {
    this.providerRegistry.register(this);
  }

  async send(payload: SendNotificationPayload): Promise<{ success: boolean; providerId?: string; error?: string }> {
    try {
      this.logger.log(`Sending email to ${payload.to} | Subject: ${payload.subject}`);
      
      // STUB: Integration with actual email provider goes here (e.g. AWS SES, SendGrid)
      // For Phase 16, we log and return success.
      
      return { success: true, providerId: `msg-${Date.now()}` };
    } catch (err) {
      const error = err as Error;
      this.logger.error(`Failed to send email to ${payload.to}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}
