import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { INotificationChannel, SendNotificationPayload } from './notification-channel.interface';
import { NotificationChannel } from '@prisma/client';
import { ProviderRegistryService } from './provider-registry.service';

@Injectable()
export class TelegramChannel implements INotificationChannel, OnModuleInit {
  private readonly logger = new Logger(TelegramChannel.name);
  
  readonly channelType = NotificationChannel.TELEGRAM;
  readonly providerName = 'internal-telegram';

  constructor(private readonly providerRegistry: ProviderRegistryService) {}

  onModuleInit() {
    this.providerRegistry.register(this);
  }

  async send(payload: SendNotificationPayload): Promise<{ success: boolean; providerId?: string; error?: string }> {
    try {
      this.logger.log(`Sending Telegram notification to ${payload.to}`);
      // STUB: Integration with Telegram bot API goes here
      return { success: true, providerId: `tg-${Date.now()}` };
    } catch (err) {
      const error = err as Error;
      this.logger.error(`Failed to send Telegram message: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}
