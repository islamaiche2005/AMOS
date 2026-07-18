import { IsString, IsEnum, IsOptional, IsUUID, IsNotEmpty } from 'class-validator';
import { OrderStatus } from '@prisma/client';

export class TransitionOrderDto {
  @IsEnum(OrderStatus)
  toStatus!: OrderStatus;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsUUID()
  warehouseId?: string;
}

export class CancelOrderDto {
  @IsString()
  @IsNotEmpty()
  reason!: string;
}

export class ReturnOrderDto {
  @IsString()
  @IsNotEmpty()
  reason!: string;
}

export class AddOrderNoteDto {
  @IsString()
  @IsNotEmpty()
  content!: string;
}
