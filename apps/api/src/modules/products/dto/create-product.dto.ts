import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsNumber, IsEnum, Min, Max, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export enum ProductStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @IsString()
  @IsOptional()
  @MaxLength(180)
  slug?: string;

  @IsString()
  @IsOptional()
  @MaxLength(120)
  sku?: string;

  @IsString()
  @IsOptional()
  @MaxLength(120)
  barcode?: string;

  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  shortDescription?: string;

  @IsEnum(ProductStatus)
  @IsOptional()
  status?: ProductStatus;

  @IsNumber()
  @Type(() => Number)
  @Min(0)
  @Max(999999999)
  price!: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(999999999)
  compareAtPrice?: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(999999999)
  costPrice?: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(999999)
  weight?: number;

  @IsBoolean()
  @IsOptional()
  trackInventory?: boolean;
}
