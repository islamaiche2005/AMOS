import { CreateShipmentPayload } from '../interfaces/shipping-provider.interface';

export interface ShipmentMapper {
  /**
   * Maps AMOS standard payload to Provider specific payload
   */
  mapCreateShipment(payload: CreateShipmentPayload): any;

  /**
   * Maps AMOS standard update payload to Provider specific payload
   */
  mapUpdateShipment(payload: any): any;

  /**
   * Maps Provider specific shipment response to AMOS standard tracking info
   */
  mapTrackingInfo(providerResponse: any): any;
  
  /**
   * Maps Provider specific full shipment response to AMOS standard details
   */
  mapShipmentDetails(providerResponse: any): any;

  /**
   * Maps Provider status string to AMOS standard status
   */
  mapStatus(providerStatus: string): string;
}
