import { ShipmentMapper } from './shipment.mapper';
import { CreateShipmentPayload } from '../interfaces/shipping-provider.interface';

export class ZRExpressMapper implements ShipmentMapper {
  mapCreateShipment(payload: CreateShipmentPayload): any {
    return {
      TypeLivraison: 0, // Domicile
      TypeColis: 0,
      Confrimee: 1, // Directly ready to ship
      Client: payload.recipientName,
      MobileA: payload.phone,
      Adresse: payload.address,
      IDWilaya: parseInt(payload.wilaya, 10) || 16,
      Commune: payload.commune,
      Total: payload.isCod ? payload.codAmount : 0,
      TProduit: 'Products',
      id_Externe: payload.orderId,
    };
  }

  mapUpdateShipment(payload: any): any {
    return payload;
  }

  mapTrackingInfo(providerResponse: any): any {
    return {
      trackingNumber: providerResponse.Tracking || providerResponse.id,
      status: this.mapStatus(providerResponse.Statut),
      labelUrl: providerResponse.label_url || null,
    };
  }

  mapShipmentDetails(providerResponse: any): any {
    return {
      trackingNumber: providerResponse.Tracking,
      status: this.mapStatus(providerResponse.Statut),
      history: providerResponse.history || [],
    };
  }

  mapStatus(providerStatus: string): string {
    const statusLower = (providerStatus || '').toLowerCase();
    
    // Procolis / ZR Express mapping
    if (statusLower.includes('livr')) return 'DELIVERED';
    if (statusLower.includes('retour')) return 'RETURNED';
    if (statusLower.includes('expédi')) return 'SHIPPED';
    if (statusLower.includes('centre')) return 'AT_SORTING_CENTER';
    
    return 'CREATED';
  }
}
