import { IsInt, Min, IsOptional } from 'class-validator';

export class UpdateInventorySettingsDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  lowStockThreshold?: number | null;
}
