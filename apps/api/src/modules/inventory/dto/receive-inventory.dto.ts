import { IsInt, Min, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReceiveInventoryDto {
  @IsInt()
  @Min(1)
  quantity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  referenceType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  referenceId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
