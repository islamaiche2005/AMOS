import {
  CreateShipmentRequest,
  CreateShipmentResponse,
} from '../dto/shipping-provider.dto';
import {
  EcotrackCreateShipmentPayload,
  EcotrackCreateShipmentResponse,
  EcotrackCourierCode,
} from './ecotrack.types';

export class EcotrackMapper {
  static toCreateShipmentPayload(
    request: CreateShipmentRequest,
    targetCourier: EcotrackCourierCode = 'DEFAULT',
  ): EcotrackCreateShipmentPayload {
    return {
      internal_courier: targetCourier,
      reference: request.shipmentId,
      recipient_name: request.recipientName,
      recipient_phone: request.recipientPhone,
      address: request.address,
      wilaya: request.wilaya,
      commune: request.commune,
      weight: request.weight,
      cod_amount: request.codAmount,
      is_cod: request.isCod,
    };
  }

  static toCreateShipmentResponse(
    response: EcotrackCreateShipmentResponse,
  ): CreateShipmentResponse {
    return {
      success: response.success,
      providerTrackingNumber: response.tracking_number,
      providerShipmentId: response.shipment_id,
      labelUrl: response.label_url,
      message: response.message,
    };
  }
}
