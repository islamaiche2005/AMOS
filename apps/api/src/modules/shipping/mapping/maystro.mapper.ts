import { ShipmentMapper } from './shipment.mapper';
import { CreateShipmentPayload } from '../interfaces/shipping-provider.interface';

export class MaystroMapper implements ShipmentMapper {
  mapCreateShipment(payload: CreateShipmentPayload): any {
    return {
      wilaya: parseInt(payload.wilaya, 10) || 16,
      commune: parseInt(payload.commune, 10) || 1, // Maystro requires commune as ID, fallback to 1
      destination_text: payload.address,
      customer_phone: payload.phone,
      customer_name: payload.recipientName,
      product_price: payload.isCod ? payload.codAmount : 0,
      delivery_type: 0, // Domicile
      express: false,
      note_to_driver: '',
      products: [{ name: 'Products', quantity: 1, price: payload.isCod ? payload.codAmount : 0 }], // Must be array
      source: 4, // Required by Maystro
      external_order_id: payload.orderId,
    };
  }

  mapUpdateShipment(payload: any): any {
    return payload;
  }

  mapTrackingInfo(providerResponse: any): any {
    return {
      trackingNumber: providerResponse.tracking || providerResponse.id,
      status: this.mapStatus(providerResponse.status),
      labelUrl: providerResponse.label_url || null,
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
    
    // Maystro mapping
    if (statusLower.includes('livr')) return 'DELIVERED';
    if (statusLower.includes('retour')) return 'RETURNED';
    if (statusLower.includes('expéd')) return 'SHIPPED';
    
    return 'CREATED';
  }
}
