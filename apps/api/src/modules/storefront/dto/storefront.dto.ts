import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AlgeriaDeliveryMode } from '../../algeria-commerce-pack/algeria-commerce-pack.types';

export class StorefrontCatalogQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24)
  limit = 12;

  @IsOptional() @IsString() @MaxLength(100)
  q?: string;

  @IsOptional() @IsString() @MaxLength(120)
  category?: string;

  @IsOptional() @IsString() @MaxLength(120)
  collection?: string;
}

export class StorefrontCheckoutLineDto {
  @IsUUID()
  productId!: string;

  @IsUUID()
  productVariantId!: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(100)
  quantity!: number;
}

export class StorefrontCheckoutDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  fullName!: string;

  @IsString() @IsNotEmpty() @MaxLength(32)
  phone!: string;

  @IsOptional() @IsString() @MaxLength(32)
  secondaryPhone?: string;

  @IsOptional() @IsEmail() @MaxLength(254)
  email?: string;

  @IsString() @IsNotEmpty() @MaxLength(32)
  wilaya!: string;

  @IsString() @IsNotEmpty() @MaxLength(120)
  commune!: string;

  @IsString() @IsNotEmpty() @MaxLength(300)
  addressLine!: string;

  @IsOptional() @IsString() @MaxLength(160)
  landmark?: string;

  @IsOptional() @IsString() @MaxLength(500)
  deliveryNotes?: string;

  @IsEnum(AlgeriaDeliveryMode)
  deliveryMode!: AlgeriaDeliveryMode;

  @IsOptional() @IsString() @MaxLength(64)
  couponCode?: string;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50)
  @ValidateNested({ each: true }) @Type(() => StorefrontCheckoutLineDto)
  items!: StorefrontCheckoutLineDto[];

  @IsOptional() @IsString() @MaxLength(500)
  customerNote?: string;
}
