import { PartialType } from '@nestjs/mapped-types';
import { CreateStoreShippingProviderDto } from './create-store-shipping-provider.dto';

export class UpdateStoreShippingProviderDto extends PartialType(CreateStoreShippingProviderDto) {}
