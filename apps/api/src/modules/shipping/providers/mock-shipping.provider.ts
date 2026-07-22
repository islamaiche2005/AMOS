import { Injectable, Logger } from '@nestjs/common';
import { 
  CreateShipmentPayload, 
  ShipmentDetails, 
  ShipmentTrackingInfo, 
  ShippingProvider 
} from '../interfaces/shipping-provider.interface';

@Injectable()
export class MockShippingProvider implements ShippingProvider {
  private readonly logger = new Logger(MockShippingProvider.name);
  readonly providerId = 'MOCK_PROVIDER';

  // In-memory store to simulate provider database
  private shipments = new Map<string, ShipmentDetails>();

  private delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async createShipment(payload: CreateShipmentPayload): Promise<ShipmentTrackingInfo> {
    this.logger.log(`Creating mock shipment for order ${payload.orderId}`);
    
    // Simulate network latency
    await this.delay(500);

    const trackingNumber = `TRK-MOCK-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const status = 'PENDING';

    this.shipments.set(trackingNumber, {
      trackingNumber,
      status,
      history: [
        { status, date: new Date(), location: 'Mock Origin Warehouse' }
      ]
    });

    return {
      trackingNumber,
      status,
      labelUrl: `https://mock-provider.com/labels/${trackingNumber}.pdf`
    };
  }

  async getShipment(trackingNumber: string): Promise<ShipmentDetails> {
    this.logger.log(`Fetching mock shipment details for ${trackingNumber}`);
    
    await this.delay(300);
    
    const shipment = this.shipments.get(trackingNumber);
    if (!shipment) {
      throw new Error(`Shipment ${trackingNumber} not found in mock provider`);
    }

    return shipment;
  }

  async cancelShipment(trackingNumber: string): Promise<boolean> {
    this.logger.log(`Cancelling mock shipment ${trackingNumber}`);
    
    await this.delay(400);

    const shipment = this.shipments.get(trackingNumber);
    if (!shipment) return false;

    shipment.status = 'CANCELLED';
    shipment.history.push({ status: 'CANCELLED', date: new Date() });
    
    return true;
  }

  async refreshStatus(trackingNumber: string): Promise<string> {
    this.logger.log(`Refreshing mock status for ${trackingNumber}`);
    
    await this.delay(200);

    const shipment = this.shipments.get(trackingNumber);
    if (!shipment) {
      throw new Error(`Shipment ${trackingNumber} not found in mock provider`);
    }

    // Optionally auto-advance status for testing purposes if it is PENDING
    if (shipment.status === 'PENDING') {
      shipment.status = 'SHIPPED';
      shipment.history.push({ status: 'SHIPPED', date: new Date() });
    }

    return shipment.status;
  }
}
