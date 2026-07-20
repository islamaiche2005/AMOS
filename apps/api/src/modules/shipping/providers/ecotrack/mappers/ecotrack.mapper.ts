import { BaseEngineMapper } from '../../../mapping/base/base-engine.mapper';
import { ShippingMappingContext } from '../../../mapping/context/shipping-mapping.context';
import { ShipmentRequest, ShipmentResult } from '../../../domain';
import { ShipmentStatus } from '../../../domain/enums/shipment-status.enum';
import { ShippingMappingException } from '../../../mapping/exceptions/shipping-mapping.exceptions';
import { EcotrackCreateShipmentRequestDto } from '../dto/requests/ecotrack-create-shipment.request.dto';
import { EcotrackCreateShipmentResponseDto } from '../dto/responses/ecotrack-create-shipment.response.dto';
import { EcotrackWilayaResolver } from '../geographic/ecotrack-wilaya.resolver';
import { WilayaProvider } from '../../../geographic/enums/wilaya-provider.enum';

/**
 * TODO: Verify against official Ecotrack API.
 * This mapper uses CourierDZ logic for Ecotrack data formats.
 */
export class EcotrackMapper extends BaseEngineMapper<
  EcotrackCreateShipmentRequestDto,
  EcotrackCreateShipmentResponseDto
> {
  // TODO: Inject via dependency injection when mapper DI is setup
  private readonly wilayaResolver = new EcotrackWilayaResolver();

  public mapToShipmentRequest(
    context: ShippingMappingContext,
    request: ShipmentRequest,
  ): EcotrackCreateShipmentRequestDto {
    const resolution = this.wilayaResolver.resolve(WilayaProvider.Ecotrack, request.recipient.address);

    if (!resolution.isResolved || !resolution.wilayaCode) {
      throw new ShippingMappingException(
        resolution.error || 'Failed to resolve Wilaya code',
        context.engineCode,
        'ShipmentRequest'
      );
    }

    const montant = request.items.reduce(
      (sum, item) => sum + (item.unitPrice?.amount || 0) * item.quantity,
      0,
    );

    return {
      reference: request.referenceId || null,
      nom_client: `${request.recipient.firstName} ${request.recipient.lastName}`,
      telephone: request.recipient.phone1,
      telephone_2: request.recipient.phone2 || null,
      adresse: request.recipient.address.streetLine1,
      code_postal: request.recipient.address.city.zipCode || null,
      commune: request.recipient.address.city.name,
      code_wilaya: String(resolution.wilayaCode),
      montant,
      remarque: request.notes || null,
      type: 1, // Assumption: 1 = Livraison
      stock: 0,
    };
  }

  public mapFromShipmentResult(
    context: ShippingMappingContext,
    response: EcotrackCreateShipmentResponseDto,
  ): ShipmentResult {
    return {
      providerShipmentId: response.tracking || '',
      providerTrackingNumber: response.tracking || '',
      status: response.success ? ShipmentStatus.Pending : ShipmentStatus.FailedDelivery,
      originalRequest: null as unknown as ShipmentRequest, // TODO: verify how to inject original request
    };
  }
}
