import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsNumber, IsBoolean, Min } from 'class-validator';

export class CreateProductVariantDto {
  @ApiPropertyOptional({ description: 'Name of the variant' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ description: 'SKU of the variant (must be unique per tenant)' })
  @IsString()
  @IsOptional()
  sku?: string;

  @ApiPropertyOptional({ description: 'Barcode of the variant (must be unique per tenant)' })
  @IsString()
  @IsOptional()
  barcode?: string;

  @ApiPropertyOptional({ description: 'Color of the variant' })
  @IsString()
  @IsOptional()
  color?: string;

  @ApiPropertyOptional({ description: 'Size of the variant' })
  @IsString()
  @IsOptional()
  size?: string;

  @ApiPropertyOptional({ description: 'Price override for this variant' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  priceOverride?: number;

  @ApiProperty({ description: 'Total physical stock quantity', default: 0 })
  @IsNumber()
  @Min(0)
  stockQuantity!: number;

  @ApiProperty({ description: 'Reserved stock quantity', default: 0 })
  @IsNumber()
  @Min(0)
  reservedQuantity!: number;

  @ApiPropertyOptional({ description: 'Weight in kg' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  weight?: number;

  @ApiProperty({ description: 'Is variant active', default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
