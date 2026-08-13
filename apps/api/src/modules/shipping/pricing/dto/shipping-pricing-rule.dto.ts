import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ShippingPricingDeliveryMode } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateShippingPricingRuleDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  enabled?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @IsInt()
  @IsOptional()
  priority?: number;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  productId?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  productVariantId?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  wilayaId?: string;

  @ApiPropertyOptional({ description: 'Trimmed commune name; authoritative commune data is deferred' })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  commune?: string;

  @ApiPropertyOptional({ enum: ShippingPricingDeliveryMode })
  @IsEnum(ShippingPricingDeliveryMode)
  @IsOptional()
  deliveryMode?: ShippingPricingDeliveryMode;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  storeShippingProviderId?: string;

  @ApiPropertyOptional({ default: 'DZD' })
  @IsString()
  @Matches(/^[A-Za-z]{3}$/)
  @IsOptional()
  currency?: string;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  basePrice?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  codFee?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  insuranceFee?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  surcharge?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  fuelSurcharge?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  remoteAreaFee?: number;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isFreeShipping?: boolean;
}

export class UpdateShippingPricingRuleDto extends PartialType(CreateShippingPricingRuleDto) {}

export class SetShippingPricingRuleEnabledDto {
  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;
}
