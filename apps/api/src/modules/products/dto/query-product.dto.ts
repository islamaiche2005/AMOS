import { IsOptional, IsString, IsInt, Min, IsEnum, Max, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { ProductStatus } from './create-product.dto';

export class QueryProductDto {
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string; // Support alternative query param for search

  @IsOptional()
  @IsString()
  sort?: string;

  @IsOptional()
  @IsEnum(['asc', 'desc'])
  dir?: 'asc' | 'desc';

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;
}
