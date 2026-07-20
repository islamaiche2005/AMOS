import { ShippingAddress } from '../../domain/models/address.model';
import { WilayaProvider } from '../enums/wilaya-provider.enum';
import { WilayaResolutionResult } from '../models/wilaya-resolution.result';

export interface WilayaResolver {
  resolve(
    provider: WilayaProvider,
    address: ShippingAddress,
  ): Promise<WilayaResolutionResult> | WilayaResolutionResult;
}
