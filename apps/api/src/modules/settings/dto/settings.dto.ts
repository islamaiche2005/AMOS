import { IsString, IsOptional, IsBoolean, IsNumber } from 'class-validator';

export class GeneralSettingsDto {
  @IsOptional()
  @IsString()
  storeName?: string;

  @IsOptional()
  @IsString()
  companyName?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  timeZone?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  dateFormat?: string;

  @IsOptional()
  @IsString()
  timeFormat?: string;
}

export class StoreSettingsDto {
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsString()
  faviconUrl?: string;

  @IsOptional()
  @IsString()
  storeEmail?: string;

  @IsOptional()
  @IsString()
  storePhone?: string;

  @IsOptional()
  @IsString()
  storeAddress?: string;

  @IsOptional()
  @IsString()
  supportEmail?: string;
}

export class OrderSettingsDto {
  @IsOptional()
  @IsString()
  defaultOrderStatus?: string;

  @IsOptional()
  @IsBoolean()
  autoConfirmation?: boolean;

  @IsOptional()
  @IsBoolean()
  autoReservation?: boolean;

  @IsOptional()
  @IsString()
  orderNumberPrefix?: string;
}

export class ShippingSettingsDto {
  @IsOptional()
  @IsString()
  defaultShippingCompany?: string;

  @IsOptional()
  @IsString()
  defaultShippingMethod?: string;

  @IsOptional()
  @IsNumber()
  defaultPackagingCost?: number;

  @IsOptional()
  @IsNumber()
  defaultConfirmationCost?: number;
}

export class NotificationSettingsDto {
  @IsOptional()
  @IsBoolean()
  emailNotifications?: boolean;

  @IsOptional()
  @IsBoolean()
  telegramNotifications?: boolean;

  @IsOptional()
  @IsBoolean()
  browserNotifications?: boolean;
}
