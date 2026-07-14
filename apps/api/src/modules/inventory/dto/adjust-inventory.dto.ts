import { IsInt, Min, IsEnum, IsString, MaxLength, IsNotEmpty, IsOptional } from 'class-validator';
import { StockMovementType } from '@amos/shared';

export class AdjustInventoryDto {
  @IsEnum(StockMovementType)
  type!: StockMovementType.ADJUSTMENT_IN | StockMovementType.ADJUSTMENT_OUT;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  referenceType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  referenceId?: string;
}
