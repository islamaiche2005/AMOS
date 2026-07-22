import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { CreateOrderDto } from '../../orders/dto/create-order.dto';

export class CheckoutRequestDto extends CreateOrderDto {
  @ApiPropertyOptional({ description: 'Payment method identifier' })
  @IsString()
  @IsOptional()
  paymentMethodId?: string;
}
