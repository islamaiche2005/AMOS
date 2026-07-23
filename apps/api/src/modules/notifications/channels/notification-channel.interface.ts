import { NotificationChannel } from '@prisma/client';

export interface SendNotificationPayload {
  to: string;
  subject?: string;
  html?: string;
  text?: string;
  data?: Record<string, any>;
  tenantId: string;
}

export interface INotificationChannel {
  readonly channelType: NotificationChannel;
  readonly providerName: string; // e.g. "aws-ses", "telegram-bot"
  
  send(payload: SendNotificationPayload): Promise<{ success: boolean; providerId?: string; error?: string }>;
}
