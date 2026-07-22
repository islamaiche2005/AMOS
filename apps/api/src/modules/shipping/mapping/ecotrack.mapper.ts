import { ShipmentMapper } from './shipment.mapper';
import { CreateShipmentPayload } from '../interfaces/shipping-provider.interface';

export class EcotrackMapper implements ShipmentMapper {
  mapCreateShipment(payload: CreateShipmentPayload): any {
    return {
      reference: payload.orderId,
      nom_client: payload.recipientName,
      telephone: payload.phone,
      adresse: payload.address,
      commune: payload.commune,
      code_wilaya: parseInt(payload.wilaya, 10) || 16, // Default or parse correctly
      montant: payload.isCod ? payload.codAmount : 0,
      produit: 'Colis', // Should be dynamically joined package items ideally
      type: 1, // 1 = Livraison
      stop_desk: 0,
    };
  }

  mapUpdateShipment(payload: any): any {
    // Ecotrack update payload mapping
    return payload;
  }

  mapTrackingInfo(providerResponse: any): any {
    return {
      trackingNumber: providerResponse.tracking || providerResponse.id,
      status: this.mapStatus(providerResponse.status),
      labelUrl: providerResponse.label_url,
    };
  }

  mapShipmentDetails(providerResponse: any): any {
    return {
      trackingNumber: providerResponse.tracking,
      status: this.mapStatus(providerResponse.status),
      history: providerResponse.history || [],
    };
  }

  mapStatus(providerStatus: string): string {
    const statusLower = (providerStatus || '').toLowerCase();
    
    // Fallback Ecotrack mapping
    if (statusLower.includes('livr')) return 'DELIVERED';
    if (statusLower.includes('retour')) return 'RETURNED';
    if (statusLower.includes('expéd')) return 'SHIPPED';
    if (statusLower.includes('centre')) return 'AT_SORTING_CENTER';
    
    return 'CREATED';
  }
}
