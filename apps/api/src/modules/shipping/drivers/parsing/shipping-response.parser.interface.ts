import {
  ShippingRawResponseContext,
  ShippingNormalizedResponse,
} from './shipping-response.context';

export interface ProviderResponseParserStrategy {
  parse<T>(
    context: ShippingRawResponseContext,
  ): Promise<ShippingNormalizedResponse<T>>;
}
