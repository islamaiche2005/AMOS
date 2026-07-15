import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateShippingRateDto } from './create-shipping-rate.dto';

export class UpdateShippingRateDto extends PartialType(OmitType(CreateShippingRateDto, ['wilayaId'] as const)) {}
