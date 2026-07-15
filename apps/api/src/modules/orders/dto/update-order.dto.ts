import { PartialType, PickType } from '@nestjs/mapped-types';
import { CreateOrderDto } from './create-order.dto';

export class UpdateOrderDto extends PartialType(
  PickType(CreateOrderDto, [
    'customerName',
    'customerPhone',
    'customerPhone2',
    'customerAddress',
    'customerNotes',
    'wilayaId',
    'deliveryCompanyId',
  ] as const),
) {}
