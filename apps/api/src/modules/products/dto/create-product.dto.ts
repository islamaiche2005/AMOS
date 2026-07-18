import { IsString, IsNotEmpty, IsOptional, IsNumber, Min, IsEnum, IsJSON, MaxLength } from 'class-validator';
import { ProductStatus } from '@amos/shared';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  slug!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(ProductStatus)
  @IsOptional()
  status?: ProductStatus;

  @IsNumber()
  @Min(0)
  price!: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  compareAtPrice?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  costPrice?: number;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  category?: string;

  @IsJSON()
  @IsOptional()
  tags?: unknown;

  @IsJSON()
  @IsOptional()
  metadata?: unknown;
}
