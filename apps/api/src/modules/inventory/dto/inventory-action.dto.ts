import { IsString, IsNumber, IsOptional } from 'class-validator';

export class AdjustInventoryDto {
  @IsString()
  inventoryId!: string;

  @IsNumber()
  quantity!: number;

  @IsString()
  reason!: string;

  @IsString()
  @IsOptional()
  notes?: string;
}