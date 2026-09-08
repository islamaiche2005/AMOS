import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsNumber, IsBoolean, IsInt, Min, Max, MaxLength } from 'class-validator';

export class CreateProductVariantDto {
  @ApiPropertyOptional({ description: 'Name of the variant' })
  @IsString()
  @IsOptional()
  @MaxLength(160)
  name?: string;

  @ApiPropertyOptional({ description: 'SKU of the variant (must be unique per tenant)' })
  @IsString()
  @IsOptional()
  @MaxLength(120)
  sku?: string;

  @ApiPropertyOptional({ description: 'Barcode of the variant (must be unique per tenant)' })
  @IsString()
  @IsOptional()
  @MaxLength(120)
  barcode?: string;

  @ApiPropertyOptional({ description: 'Color of the variant' })
  @IsString()
  @IsOptional()
  @MaxLength(80)
  color?: string;

  @ApiPropertyOptional({ description: 'Size of the variant' })
  @IsString()
  @IsOptional()
  @MaxLength(80)
  size?: string;

  @ApiPropertyOptional({ description: 'Price override for this variant' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(999999999)
  priceOverride?: number;

  @ApiProperty({ description: 'Total physical stock quantity', default: 0 })
  @IsInt()
  @Min(0)
  @Max(1000000)
  stockQuantity!: number;

  @ApiProperty({ description: 'Reserved stock quantity', default: 0 })
  @IsInt()
  @Min(0)
  @Max(1000000)
  reservedQuantity!: number;

  @ApiPropertyOptional({ description: 'Weight in kg' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(999999)
  weight?: number;

  @ApiProperty({ description: 'Is variant active', default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
