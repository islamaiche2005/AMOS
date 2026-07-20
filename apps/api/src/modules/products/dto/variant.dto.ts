import { Type } from 'class-transformer';
import { IsString, IsNotEmpty, IsOptional, IsNumber, IsBoolean, IsArray, ValidateNested } from 'class-validator';

class ProductAttributeDto {
  @IsString()
  @IsNotEmpty()
  key!: string;

  @IsString()
  @IsNotEmpty()
  value!: string;
}

class ProductPricingOverrideDto {
  @IsNumber()
  @IsNotEmpty()
  basePrice!: number;

  @IsString()
  @IsNotEmpty()
  currency!: string;

  @IsNumber()
  @IsOptional()
  compareAtPrice?: number;

  @IsNumber()
  @IsOptional()
  costPrice?: number;

  @IsBoolean()
  @IsOptional()
  isTaxable?: boolean;
}

export class AddVariantDto {
  @IsString()
  @IsNotEmpty()
  sku!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductAttributeDto)
  attributes!: ProductAttributeDto[];

  @IsString()
  @IsOptional()
  stockReference?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ProductPricingOverrideDto)
  priceOverride?: ProductPricingOverrideDto;
}

export class UpdateVariantDto {
  @IsString()
  @IsNotEmpty()
  sku!: string;

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => ProductAttributeDto)
  attributes?: ProductAttributeDto[];

  @IsString()
  @IsOptional()
  stockReference?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ProductPricingOverrideDto)
  priceOverride?: ProductPricingOverrideDto;
}

export class RemoveVariantDto {
  @IsString()
  @IsNotEmpty()
  sku!: string;
}
