import { IsString, IsNumber, IsOptional, IsEnum, IsObject } from 'class-validator';
import { PaymentMethod } from '@prisma/client';

export class CapturePaymentDto {
  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @IsNumber()
  amount!: number;

  @IsString()
  @IsOptional()
  reference?: string;

  @IsObject()
  @IsOptional()
  metadata?: Record<string, any>;
}