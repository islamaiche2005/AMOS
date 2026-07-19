import { Injectable } from '@nestjs/common';
import {
  ShippingRawResponseContext,
  ShippingNormalizedResponse,
} from './shipping-response.context';
import { ProviderResponseParserStrategy } from './shipping-response.parser.interface';

@Injectable()
export class ShippingResponseParser {
  /**
   * Orchestrates the parsing of a raw HTTP response into a normalized AMOS response.
   * Validates the structure before delegating to the provider-specific strategy.
   */
  async parseResponse<T>(
    rawContext: ShippingRawResponseContext,
    providerParser: ProviderResponseParserStrategy,
  ): Promise<ShippingNormalizedResponse<T>> {
    this.validateRawContext(rawContext);

    // Delegate extraction and mapping to the provider-specific parser
    const normalizedResponse = await providerParser.parse<T>(rawContext);

    return normalizedResponse;
  }

  private validateRawContext(context: ShippingRawResponseContext): void {
    if (!context) {
      throw new Error('Raw response context is required');
    }
    if (context.statusCode === undefined || context.statusCode === null) {
      throw new Error('Raw response must include a status code');
    }
    if (!context.metadata || !context.metadata.providerCode) {
      throw new Error('Raw response must include metadata with providerCode');
    }
  }
}
