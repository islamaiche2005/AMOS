import { IsString, IsNumber, IsOptional, IsObject, IsEnum } from 'class-validator';
import { TransactionDirection, TransactionType } from '@prisma/client';

export class AdjustPaymentDto {
  @IsEnum(TransactionDirection)
  direction!: TransactionDirection;

  @IsEnum(TransactionType)
  type!: TransactionType;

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