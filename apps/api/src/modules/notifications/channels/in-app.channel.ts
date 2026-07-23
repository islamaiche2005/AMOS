import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { INotificationChannel, SendNotificationPayload } from './notification-channel.interface';
import { NotificationChannel } from '@prisma/client';
import { ProviderRegistryService } from './provider-registry.service';

@Injectable()
export class InAppChannel implements INotificationChannel, OnModuleInit {
  private readonly logger = new Logger(InAppChannel.name);
  
  readonly channelType = NotificationChannel.IN_APP;
  readonly providerName = 'internal-in-app';

  constructor(private readonly providerRegistry: ProviderRegistryService) {}

  onModuleInit() {
    this.providerRegistry.register(this);
  }

  async send(payload: SendNotificationPayload): Promise<{ success: boolean; providerId?: string; error?: string }> {
    try {
      this.logger.log(`Sending in-app notification to user ${payload.to}`);
      // The InApp channel doesn't need to do anything external.
      // The Notification record is already created by NotificationService.
      // If we had websockets, we would emit the event here.
      return { success: true, providerId: `inapp-${Date.now()}` };
    } catch (err) {
      const error = err as Error;
      this.logger.error(`Failed to send in-app notification: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}
