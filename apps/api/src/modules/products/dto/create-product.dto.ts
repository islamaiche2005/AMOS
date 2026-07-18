import { IsString, IsOptional, IsEnum, IsNumber, IsBoolean } from 'class-validator';
import { ProductVisibility } from '@prisma/client';

export class CreateProductDto {
  @IsString()
  name!: string;

  @IsString()
  slug!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(ProductVisibility)
  @IsOptional()
  visibility?: ProductVisibility;

  @IsString()
  @IsOptional()
  categoryId?: string;

  @IsString()
  @IsOptional()
  brandId?: string;

  @IsNumber()
  price!: number;

  @IsString()
  @IsOptional()
  sku?: string;

  @IsString()
  @IsOptional()
  barcode?: string;

  @IsBoolean()
  @IsOptional()
  isDigital?: boolean;

  @IsBoolean()
  @IsOptional()
  requiresShipping?: boolean;
}
