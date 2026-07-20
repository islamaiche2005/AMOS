import {
  ShipmentRequest,
  ShipmentResult,
  TrackingHistory,
  TrackingEvent,
  ShippingLabel,
  RateQuote,
  PickupRequest,
  AddressValidationResult,
} from '../../domain';
import { ShippingMappingContext } from '../context/shipping-mapping.context';

export interface ShippingEngineMapper<TProviderRequest = any, TProviderResponse = any> {
  // Core: To Provider
  mapToShipmentRequest(context: ShippingMappingContext, request: ShipmentRequest): TProviderRequest;
  mapToPickupRequest(context: ShippingMappingContext, request: PickupRequest): TProviderRequest;
  mapToRateQuoteRequest(context: ShippingMappingContext, request: ShipmentRequest): TProviderRequest;

  // Core: From Provider
  mapFromShipmentResult(context: ShippingMappingContext, response: TProviderResponse): ShipmentResult;
  mapFromTrackingHistory(context: ShippingMappingContext, response: TProviderResponse): TrackingHistory;
  mapFromTrackingEvent(context: ShippingMappingContext, event: any): TrackingEvent;
  mapFromShippingLabel(context: ShippingMappingContext, response: TProviderResponse): ShippingLabel;
  mapFromRateQuote(context: ShippingMappingContext, response: TProviderResponse): RateQuote;
  mapFromAddressValidation(context: ShippingMappingContext, response: TProviderResponse): AddressValidationResult;
}
