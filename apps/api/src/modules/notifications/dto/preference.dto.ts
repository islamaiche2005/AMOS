import { IsEnum, IsBoolean } from 'class-validator';
import { NotificationChannel } from '@prisma/client';

export class UpdatePreferenceDto {
  @IsEnum(NotificationChannel)
  channel!: NotificationChannel;

  @IsBoolean()
  enabled!: boolean;
}
