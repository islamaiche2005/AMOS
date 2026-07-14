import { IsString, IsOptional, ValidateNested, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';

export class GeneralSettingsDto {
  @IsString() @IsOptional() currency?: string;
  @IsString() @IsOptional() locale?: string;
  @IsString() @IsOptional() timezone?: string;
  @IsString() @IsOptional() country?: string;
  @IsString() @IsOptional() phone?: string;
  @IsString() @IsOptional() email?: string;
}

export class OrderSettingsDto {
  @IsBoolean() @IsOptional() requirePhone2?: boolean;
  @IsBoolean() @IsOptional() requireAddress?: boolean;
}

export class CheckoutSettingsDto {
  @IsBoolean() @IsOptional() allowGuestCheckout?: boolean;
}

export class NotificationSettingsDto {
  @IsBoolean() @IsOptional() emailOnNewOrder?: boolean;
}

export class UpdateStoreSettingsDto {
  @ValidateNested()
  @Type(() => GeneralSettingsDto)
  @IsOptional()
  general?: GeneralSettingsDto;

  @ValidateNested()
  @Type(() => OrderSettingsDto)
  @IsOptional()
  orders?: OrderSettingsDto;

  @ValidateNested()
  @Type(() => CheckoutSettingsDto)
  @IsOptional()
  checkout?: CheckoutSettingsDto;

  @ValidateNested()
  @Type(() => NotificationSettingsDto)
  @IsOptional()
  notifications?: NotificationSettingsDto;
}
