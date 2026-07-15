import { IsString, IsNotEmpty, IsBoolean, IsNumber, Min, IsOptional } from 'class-validator';

export class CreateShippingRateDto {
  @IsString()
  @IsNotEmpty()
  wilayaId!: string;

  @IsNumber()
  @Min(0)
  homeDeliveryPrice!: number;

  @IsNumber()
  @Min(0)
  officeDeliveryPrice!: number;

  @IsOptional()
  @IsBoolean()
  homeDeliveryEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  officeDeliveryEnabled?: boolean;
}
