import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ShipmentHandoffDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  orderId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  courierAccountId!: string;
}

export class FulfillmentShipmentHandoffDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  courierAccountId!: string;
}

export class EligibleCourierAccountsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  warehouseId!: string;
}
