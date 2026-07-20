import { ShippingHttpClient } from '../../../http/shipping-http.client';
import { EcotrackAuthStrategy } from '../auth/ecotrack.auth';
import { EcotrackCreateShipmentRequestDto } from '../dto/requests/ecotrack-create-shipment.request.dto';
import { EcotrackCreateShipmentResponseDto } from '../dto/responses/ecotrack-create-shipment.response.dto';

/**
 * TODO: Verify against official Ecotrack API.
 * HTTP Client wrapper based on CourierDZ endpoints.
 */
export class EcotrackClient {
  constructor(
    private readonly httpClient: ShippingHttpClient,
    private readonly authStrategy: EcotrackAuthStrategy,
  ) {}

  public async createOrder(
    payload: EcotrackCreateShipmentRequestDto,
  ): Promise<EcotrackCreateShipmentResponseDto> {
    // TODO: Verify endpoint against official Ecotrack API
    const headers = this.authStrategy.getHeaders();

    const response = await this.httpClient.post<EcotrackCreateShipmentResponseDto>(
      '/api/v1/create/order',
      payload,
      { headers },
    );

    if (!response.data.success) {
      throw new Error(`Ecotrack Create Order failed: ${response.data.message || 'Unknown error'}`);
    }

    return response.data;
  }
}
