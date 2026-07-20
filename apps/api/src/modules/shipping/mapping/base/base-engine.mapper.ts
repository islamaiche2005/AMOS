import { ShippingEngineMapper } from '../interfaces/shipping-engine.mapper';
import { ShippingMappingContext } from '../context/shipping-mapping.context';
import { ProviderMappingNotSupportedException } from '../exceptions/shipping-mapping.exceptions';

export abstract class BaseEngineMapper<TProviderReq = any, TProviderRes = any>
  implements ShippingEngineMapper<TProviderReq, TProviderRes>
{
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public mapToShipmentRequest(context: ShippingMappingContext, request: any): TProviderReq {
    throw new ProviderMappingNotSupportedException(context.engineCode, 'ShipmentRequest');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public mapToPickupRequest(context: ShippingMappingContext, request: any): TProviderReq {
    throw new ProviderMappingNotSupportedException(context.engineCode, 'PickupRequest');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public mapToRateQuoteRequest(context: ShippingMappingContext, request: any): TProviderReq {
    throw new ProviderMappingNotSupportedException(context.engineCode, 'RateQuoteRequest');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public mapFromShipmentResult(context: ShippingMappingContext, response: TProviderRes): any {
    throw new ProviderMappingNotSupportedException(context.engineCode, 'ShipmentResult');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public mapFromTrackingHistory(context: ShippingMappingContext, response: TProviderRes): any {
    throw new ProviderMappingNotSupportedException(context.engineCode, 'TrackingHistory');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public mapFromTrackingEvent(context: ShippingMappingContext, event: any): any {
    throw new ProviderMappingNotSupportedException(context.engineCode, 'TrackingEvent');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public mapFromShippingLabel(context: ShippingMappingContext, response: TProviderRes): any {
    throw new ProviderMappingNotSupportedException(context.engineCode, 'ShippingLabel');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public mapFromRateQuote(context: ShippingMappingContext, response: TProviderRes): any {
    throw new ProviderMappingNotSupportedException(context.engineCode, 'RateQuote');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public mapFromAddressValidation(context: ShippingMappingContext, response: TProviderRes): any {
    throw new ProviderMappingNotSupportedException(context.engineCode, 'AddressValidationResult');
  }
}
