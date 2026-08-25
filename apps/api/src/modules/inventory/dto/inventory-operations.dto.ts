import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { InventoryStatus } from '../domain/enums/inventory-status.enum';
import { AdjustmentReason } from '../domain/enums/adjustment-reason.enum';

const MAX_OPERATION_QUANTITY = 1_000_000;

export class InventoryOperationsQueryDto {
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

  @IsString()
  @MaxLength(100)
  @IsOptional()
  search?: string;

  @IsUUID()
  @IsOptional()
  warehouseId?: string;

  @IsEnum(InventoryStatus)
  @IsOptional()
  status?: InventoryStatus;

  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  @IsOptional()
  lowStock?: boolean;
}

export class WarehouseOperationsQueryDto {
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
  limit = 50;

  @IsString()
  @MaxLength(100)
  @IsOptional()
  search?: string;

  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  @IsOptional()
  active?: boolean;
}

export class InventoryMovementQueryDto {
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
}

export class ReceiveInventoryDto {
  @IsUUID()
  warehouseId!: string;

  @IsUUID()
  productVariantId!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_OPERATION_QUANTITY)
  quantity!: number;

  @IsString()
  @MaxLength(120)
  @IsOptional()
  reference?: string;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  note?: string;
}

export class AdjustInventoryDto {
  @IsInt()
  @Min(-MAX_OPERATION_QUANTITY)
  @Max(MAX_OPERATION_QUANTITY)
  quantityChange!: number;

  @IsEnum(AdjustmentReason)
  reason!: AdjustmentReason;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  note?: string;
}

export class TransferInventoryOperationDto {
  @IsUUID()
  sourceWarehouseId!: string;

  @IsUUID()
  destinationWarehouseId!: string;

  @IsUUID()
  productVariantId!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_OPERATION_QUANTITY)
  quantity!: number;

  @IsString()
  @MaxLength(120)
  @IsOptional()
  reference?: string;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  note?: string;
}
