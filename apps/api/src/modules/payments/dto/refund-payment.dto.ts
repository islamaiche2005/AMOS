import { IsString, IsNumber, IsOptional, IsObject } from 'class-validator';

export class RefundPaymentDto {
  @IsNumber()
  amount!: number;

  @IsString()
  reason!: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsObject()
  @IsOptional()
  metadata?: Record<string, any>;
}