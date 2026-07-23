import { Injectable, Logger } from '@nestjs/common';
import { INotificationChannel } from './notification-channel.interface';
import { NotificationChannel } from '@prisma/client';

@Injectable()
export class ProviderRegistryService {
  private readonly logger = new Logger(ProviderRegistryService.name);
  private readonly providers = new Map<NotificationChannel, INotificationChannel[]>();

  register(provider: INotificationChannel) {
    if (!this.providers.has(provider.channelType)) {
      this.providers.set(provider.channelType, []);
    }
    this.providers.get(provider.channelType)!.push(provider);
    this.logger.log(`Registered notification provider: ${provider.providerName} for channel ${provider.channelType}`);
  }

  getProvidersForChannel(channel: NotificationChannel): INotificationChannel[] {
    return this.providers.get(channel) || [];
  }

  getDefaultProvider(channel: NotificationChannel): INotificationChannel | undefined {
    const channelProviders = this.providers.get(channel);
    if (!channelProviders || channelProviders.length === 0) return undefined;
    return channelProviders[0];
  }
}
