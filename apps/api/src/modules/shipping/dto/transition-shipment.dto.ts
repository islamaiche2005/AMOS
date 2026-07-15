import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';
import { ShipmentStatus } from '@amos/shared';

export class TransitionShipmentDto {
  @IsEnum(ShipmentStatus)
  @IsNotEmpty()
  toStatus!: ShipmentStatus;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  trackingNumber?: string;

  @IsOptional()
  @IsString()
  externalShipmentId?: string;
}
