import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsEmail, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Min, ValidateNested } from 'class-validator';
import { DeliveryType } from '@prisma/client';

export class CreateOrderItemDto {
  @ApiProperty({ description: 'The ID of the product' })
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @ApiProperty({ description: 'The ID of the product variant' })
  @IsUUID()
  @IsNotEmpty()
  productVariantId!: string;

  @ApiProperty({ description: 'Quantity to order', minimum: 1 })
  @IsNumber()
  @Min(1)
  quantity!: number;
}

export class CreateOrderDto {
  @ApiProperty({ description: 'The store ID where the order is placed' })
  @IsUUID()
  @IsNotEmpty()
  storeId!: string;

  @ApiPropertyOptional({ description: 'The ID of the customer placing the order' })
  @IsUUID()
  @IsOptional()
  customerId?: string;

  @ApiPropertyOptional({ description: 'Notes for the order' })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({ description: 'Shipping cost to add to the order' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  shippingCost?: number;

  @ApiPropertyOptional({ description: 'Discount to subtract from the order' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  discount?: number;
  @ApiPropertyOptional({ description: 'Coupon code to apply' })
  @IsString()
  @IsOptional()
  couponCode?: string;

  @ApiPropertyOptional({ description: 'Shipping method ID (e.g. flat, wilaya)' })
  @IsString()
  @IsOptional()
  shippingMethodId?: string;

  @ApiPropertyOptional({ description: 'Wilaya ID for shipping calculation' })
  @IsString()
  @IsOptional()
  wilayaId?: string;

  @ApiPropertyOptional({ description: 'Customer name (guest)' })
  @IsString()
  @IsOptional()
  customerName?: string;

  @ApiPropertyOptional({ description: 'Customer phone (guest)' })
  @IsString()
  @IsOptional()
  customerPhone?: string;

  @ApiPropertyOptional({ description: 'Secondary customer phone' })
  @IsString()
  @IsOptional()
  customerPhone2?: string;

  @ApiPropertyOptional({ description: 'Customer email' })
  @IsEmail()
  @IsOptional()
  customerEmail?: string;

  @ApiPropertyOptional({ enum: DeliveryType })
  @IsEnum(DeliveryType)
  @IsOptional()
  deliveryType?: DeliveryType;

  @ApiPropertyOptional({ description: 'Commune ID' })
  @IsString()
  @IsOptional()
  communeId?: string;

  @ApiPropertyOptional({ description: 'Street address' })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ description: 'Delivery instructions' })
  @IsString()
  @IsOptional()
  deliveryInstructions?: string;

  @ApiProperty({ type: [CreateOrderItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];
}
