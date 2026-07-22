import { ShipmentMapper } from './shipment.mapper';
import { CreateShipmentPayload } from '../interfaces/shipping-provider.interface';

export class YalidineMapper implements ShipmentMapper {
  mapCreateShipment(payload: CreateShipmentPayload): any {
    const names = payload.recipientName.split(' ');
    const firstname = names[0] || '';
    const familyname = names.slice(1).join(' ') || 'Client';

    let weight = 0, length = 0, width = 0, height = 0;
    if (payload.packages && payload.packages.length > 0) {
      weight = payload.packages[0].weight || 0;
      length = payload.packages[0].length || 0;
      width = payload.packages[0].width || 0;
      height = payload.packages[0].height || 0;
    }

    return {
      order_id: payload.orderId,
      firstname,
      familyname,
      contact_phone: payload.phone,
      address: payload.address,
      to_commune_name: payload.commune,
      to_wilaya_name: payload.wilaya,
      product_list: 'Products',
      price: payload.isCod ? payload.codAmount : 0,
      do_insurance: false,
      declared_value: 0,
      length,
      width,
      height,
      weight,
      freeshipping: !payload.isCod,
      is_stopdesk: false, // Could be determined by address or delivery type
      has_exchange: false,
    };
  }

  mapUpdateShipment(payload: any): any {
    return payload;
  }

  mapTrackingInfo(providerResponse: any): any {
    return {
      trackingNumber: providerResponse.tracking || providerResponse.id,
      status: this.mapStatus(providerResponse.status),
      labelUrl: providerResponse.label,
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
    
    // Yalidine specific mapping
    if (statusLower.includes('livr')) return 'DELIVERED';
    if (statusLower.includes('retour')) return 'RETURNED';
    if (statusLower.includes('expédi')) return 'SHIPPED';
    if (statusLower.includes('hub')) return 'AT_SORTING_CENTER';
    if (statusLower.includes('prêt')) return 'READY_TO_SHIP';
    
    return 'CREATED';
  }
}
