import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ReturnDisposition, ReturnStatus } from '@prisma/client';

const MAX_RETURN_LINES = 100;
const MAX_RETURN_QUANTITY = 1_000_000;

export class ReturnOperationsQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit = 20;

  @IsEnum(ReturnStatus)
  @IsOptional()
  status?: ReturnStatus;

  @IsUUID()
  @IsOptional()
  warehouseId?: string;

  @IsString()
  @MaxLength(80)
  @IsOptional()
  orderReference?: string;

  @IsISO8601({ strict: true })
  @IsOptional()
  createdFrom?: string;

  @IsISO8601({ strict: true })
  @IsOptional()
  createdTo?: string;

  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  @IsOptional()
  received?: boolean;

  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  @IsOptional()
  inspectionPending?: boolean;
}

export class CreateReturnLineDto {
  @IsUUID()
  orderItemId!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_RETURN_QUANTITY)
  quantity!: number;
}

export class CreateReturnDto {
  @IsUUID()
  orderId!: string;

  @IsUUID()
  @IsOptional()
  shipmentId?: string;

  @IsString()
  @MaxLength(500)
  reason!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_RETURN_LINES)
  @ValidateNested({ each: true })
  @Type(() => CreateReturnLineDto)
  items!: CreateReturnLineDto[];
}

export class ReturnReceiptLineDto {
  @IsUUID()
  returnItemId!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_RETURN_QUANTITY)
  quantity!: number;
}

export class ReceiveReturnDto {
  @IsUUID()
  warehouseId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_RETURN_LINES)
  @ValidateNested({ each: true })
  @Type(() => ReturnReceiptLineDto)
  items!: ReturnReceiptLineDto[];

  @IsString()
  @MaxLength(500)
  @IsOptional()
  note?: string;
}

export class ReturnInspectionLineDto {
  @IsUUID()
  returnItemId!: string;

  @IsEnum(ReturnDisposition)
  disposition!: ReturnDisposition;
}

export class InspectReturnDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_RETURN_LINES)
  @ValidateNested({ each: true })
  @Type(() => ReturnInspectionLineDto)
  items!: ReturnInspectionLineDto[];

  @IsString()
  @MaxLength(500)
  @IsOptional()
  note?: string;
}

export class ReturnActionNoteDto {
  @IsString()
  @MaxLength(500)
  @IsOptional()
  note?: string;
}
