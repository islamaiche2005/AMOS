import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { AdjustmentReason } from '../domain/enums/adjustment-reason.enum';

export class AdjustStockDto {
  @IsEnum(AdjustmentReason)
  reason!: AdjustmentReason;

  @IsNumber()
  quantityChange!: number;

  @IsString()
  @IsOptional()
  note?: string;
}
