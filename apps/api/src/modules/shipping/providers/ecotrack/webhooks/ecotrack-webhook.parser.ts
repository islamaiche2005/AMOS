import { ShipmentLifecycleState } from '../../../lifecycle/enums/shipment-lifecycle-state.enum';
import { ProviderWebhookParser } from '../../../webhooks/interfaces/provider-webhook-parser.interface';
import { ShippingWebhookContext } from '../../../webhooks/context/shipping-webhook.context';
import { ProviderWebhookEvent } from '../../../webhooks/models/provider-webhook-event.model';

/**
 * EcotrackWebhookParser
 *
 * Translates Ecotrack-specific webhook payloads into normalized ProviderWebhookEvents.
 *
 * TODO: Verify against official Ecotrack API webhook documentation.
 * Assumptions based on CourierDZ reference implementation.
 */
export class EcotrackWebhookParser implements ProviderWebhookParser {
  public readonly providerCode = 'ECOTRACK';

  /**
   * TODO: Verify against official Ecotrack API.
   * Maps Ecotrack status codes/names to AMOS lifecycle states.
   * Provider-specific names are contained here and NEVER leak past this boundary.
   */
  private readonly statusMap: Record<string, ShipmentLifecycleState> = {
    'pris_en_charge': ShipmentLifecycleState.PICKED_UP,
    'en_transit': ShipmentLifecycleState.IN_TRANSIT,
    'en_cours_de_livraison': ShipmentLifecycleState.OUT_FOR_DELIVERY,
    'livré': ShipmentLifecycleState.DELIVERED,
    'livre': ShipmentLifecycleState.DELIVERED,
    'echec_livraison': ShipmentLifecycleState.DELIVERY_FAILED,
    'retour': ShipmentLifecycleState.RETURNED,
    'annulé': ShipmentLifecycleState.CANCELLED,
    'annule': ShipmentLifecycleState.CANCELLED,
  };

  public validate(context: ShippingWebhookContext): boolean {
    const payload = context.rawPayload as Record<string, unknown>;
    if (!payload || typeof payload !== 'object') {
      return false;
    }

    // TODO: Verify required fields against official Ecotrack webhook spec
    const hasTrackingId = typeof payload['tracking'] === 'string' || typeof payload['id'] === 'string';
    const hasStatus = typeof payload['status'] === 'string' || typeof payload['statut'] === 'string';

    return hasTrackingId && hasStatus;
  }

  public parse(context: ShippingWebhookContext): ProviderWebhookEvent[] {
    const payload = context.rawPayload as Record<string, unknown>;
    const rawStatus = ((payload['status'] || payload['statut']) as string).toLowerCase();
    const trackingId = (payload['tracking'] || payload['id']) as string;

    const targetState = this.statusMap[rawStatus];
    if (!targetState) {
      // Unknown provider status — return empty to avoid corrupting the lifecycle.
      // The Application Layer should log this for investigation.
      return [];
    }

    const event: ProviderWebhookEvent = {
      providerCode: this.providerCode,
      providerShipmentId: trackingId,
      amosShipmentId: payload['reference'] as string | undefined,
      targetState,
      providerTimestamp: payload['date']
        ? new Date(payload['date'] as string)
        : context.receivedAt,
      rawEventType: rawStatus,
      location: payload['commune'] as string | undefined,
      message: payload['remarque'] as string | undefined,
      metadata: {
        originalPayload: payload,
      },
    };

    return [event];
  }
}
