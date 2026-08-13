import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FulfillmentStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const optionalBoolean = ({ value }: { value: unknown }) => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export class FulfillmentQueueQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit = 20;

  @ApiPropertyOptional({ enum: FulfillmentStatus })
  @IsEnum(FulfillmentStatus)
  @IsOptional()
  state?: FulfillmentStatus;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  createdFrom?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  createdTo?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsString()
  @MaxLength(100)
  @IsOptional()
  search?: string;

  @ApiPropertyOptional()
  @Transform(optionalBoolean)
  @IsBoolean()
  @IsOptional()
  shortage?: boolean;

  @ApiPropertyOptional()
  @Transform(optionalBoolean)
  @IsBoolean()
  @IsOptional()
  ready?: boolean;
}

export class FulfillmentQuantityItemDto {
  @ApiProperty()
  @IsUUID()
  orderItemId!: string;

  @ApiProperty({ minimum: 0, description: 'Absolute item quantity, not a delta' })
  @IsInt()
  @Min(0)
  quantity!: number;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  @IsOptional()
  operationalNote?: string;
}

export class RecordFulfillmentQuantitiesDto {
  @ApiProperty({ type: [FulfillmentQuantityItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => FulfillmentQuantityItemDto)
  items!: FulfillmentQuantityItemDto[];
}

export class ReportFulfillmentShortageDto {
  @ApiProperty()
  @IsUUID()
  orderItemId!: string;

  @ApiProperty({ minimum: 0, description: 'Absolute shortage quantity; zero clears it' })
  @IsInt()
  @Min(0)
  shortageQuantity!: number;

  @ApiPropertyOptional({ maxLength: 250 })
  @IsString()
  @MaxLength(250)
  @IsOptional()
  shortageReason?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  @IsOptional()
  operationalNote?: string;
}

export class TransitionFulfillmentDto {
  @ApiProperty({ enum: FulfillmentStatus })
  @IsEnum(FulfillmentStatus)
  to!: FulfillmentStatus;
}
