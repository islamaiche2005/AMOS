import { IsString, IsNotEmpty, IsOptional, IsEnum, IsArray, ValidateNested, IsNumber, Min, IsObject } from 'class-validator';
import { Type } from 'class-transformer';
import { OrderSource } from '../domain/enums/order-source.enum';
import { OrderPriority } from '../domain/enums/order-priority.enum';

export class RESTOrderAddressDto {
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsString()
  @IsNotEmpty()
  phone!: string;

  @IsOptional()
  @IsString()
  phone2?: string;

  @IsString()
  @IsNotEmpty()
  streetLine1!: string;

  @IsOptional()
  @IsString()
  streetLine2?: string;

  @IsString()
  @IsNotEmpty()
  city!: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  zipCode?: string;

  @IsString()
  @IsNotEmpty()
  country!: string;

  @IsOptional()
  @IsNumber()
  latitude?: number;

  @IsOptional()
  @IsNumber()
  longitude?: number;
}

export class RESTOrderMoneyDto {
  @IsNumber()
  @Min(0)
  amount!: number;

  @IsString()
  @IsNotEmpty()
  currency!: string;
}

export class RESTCreateOrderItemDto {
  @IsString()
  @IsNotEmpty()
  productId!: string;

  @IsOptional()
  @IsString()
  variantId?: string;

  @IsString()
  @IsNotEmpty()
  skuSnapshot!: string;

  @IsString()
  @IsNotEmpty()
  productNameSnapshot!: string;

  @IsNumber()
  @Min(1)
  quantity!: number;

  @IsObject()
  @ValidateNested()
  @Type(() => RESTOrderMoneyDto)
  unitPrice!: RESTOrderMoneyDto;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => RESTOrderMoneyDto)
  discount?: RESTOrderMoneyDto;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => RESTOrderMoneyDto)
  tax?: RESTOrderMoneyDto;

  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class CreateOrderDto {
  @IsString()
  @IsNotEmpty()
  tenantId!: string;

  @IsString()
  @IsNotEmpty()
  customerId!: string;

  @IsObject()
  @ValidateNested()
  @Type(() => RESTOrderAddressDto)
  deliveryAddress!: RESTOrderAddressDto;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => RESTOrderAddressDto)
  billingAddress?: RESTOrderAddressDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RESTCreateOrderItemDto)
  items!: RESTCreateOrderItemDto[];

  @IsEnum(OrderSource)
  source!: OrderSource;

  @IsOptional()
  @IsEnum(OrderPriority)
  priority?: OrderPriority;

  @IsOptional()
  @IsString()
  externalReference?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
