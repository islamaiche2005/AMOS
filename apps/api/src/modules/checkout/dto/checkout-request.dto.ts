import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AlgeriaDeliveryMode } from '../../algeria-commerce-pack/algeria-commerce-pack.types';

export class AlgeriaCheckoutLineDto {
  @ApiProperty({ description: 'Product ID from the target store' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ description: 'Variant ID belonging to the selected product' })
  @IsUUID()
  productVariantId!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class CheckoutRequestDto {
  @ApiProperty({ description: 'Explicit target store ID' })
  @IsUUID()
  storeId!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiProperty({ description: 'Algerian mobile number' })
  @IsString()
  @IsNotEmpty()
  phone!: string;

  @ApiPropertyOptional({ description: 'Optional second Algerian mobile number' })
  @IsString()
  @IsOptional()
  secondaryPhone?: string;

  @ApiPropertyOptional()
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiProperty({ description: 'Algeria Commerce Pack Wilaya ID or code' })
  @IsString()
  @IsNotEmpty()
  wilaya!: string;

  @ApiProperty({ description: 'Typed commune value pending an authoritative commune dataset' })
  @IsString()
  @IsNotEmpty()
  commune!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  addressLine!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  landmark?: string;

  @ApiPropertyOptional({ description: 'Delivery instructions, excluding internal state' })
  @IsString()
  @IsOptional()
  deliveryNotes?: string;

  @ApiProperty({ enum: AlgeriaDeliveryMode })
  @IsEnum(AlgeriaDeliveryMode)
  deliveryMode!: AlgeriaDeliveryMode;

  @ApiPropertyOptional({ description: 'Optional store-scoped shipping provider selection' })
  @IsUUID()
  @IsOptional()
  storeShippingProviderId?: string;

  @ApiProperty({ type: [AlgeriaCheckoutLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AlgeriaCheckoutLineDto)
  items!: AlgeriaCheckoutLineDto[];

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  customerNote?: string;

  @ApiPropertyOptional({ description: 'Optional store-valid coupon code' })
  @IsString()
  @MaxLength(64)
  @IsOptional()
  couponCode?: string;
}
