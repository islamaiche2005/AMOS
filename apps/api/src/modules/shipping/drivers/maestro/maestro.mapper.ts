import {
  CreateShipmentRequest,
  CreateShipmentResponse,
} from '../dto/shipping-provider.dto';
import {
  MaestroCreateOrderRequest,
  MaestroCreateOrderResponse,
} from './maestro.types';

export class MaestroMapper {
  static toCreateOrderRequest(
    request: CreateShipmentRequest,
  ): MaestroCreateOrderRequest {
    return {
      order_reference: request.shipmentId,
      customer_name: request.recipientName,
      customer_phone: request.recipientPhone,
      destination_address: request.address,
      destination_city: request.wilaya,
      package_weight: request.weight,
      payment_amount: request.codAmount,
      cash_on_delivery: request.isCod,
    };
  }

  static toCreateShipmentResponse(
    response: MaestroCreateOrderResponse,
  ): CreateShipmentResponse {
    return {
      success: response.success,
      providerTrackingNumber: response.tracking_code,
      providerShipmentId: response.order_id,
      labelUrl: response.label_download_link,
      message: response.error_message,
    };
  }
}
