import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class ReserveStockDto {
  @IsString()
  @IsNotEmpty()
  referenceId!: string;

  @IsNumber()
  @Min(1)
  quantity!: number;

  @IsDateString()
  @IsOptional()
  expiresAt?: Date;
}
