import { ShippingEngine } from '../shipping-engine.base';
import { ShippingEngineConfiguration, ShippingEngineMetadata } from '../shipping-engine.types';

export class ProcolisEngine extends ShippingEngine {
  constructor(config: ShippingEngineConfiguration) {
    super(config);
  }

  public get metadata(): ShippingEngineMetadata {
    return {
      name: 'Procolis Engine',
      engineVersion: '1.0.0',
    };
  }

  public getAuthStrategy(): any {
    throw new Error('Not implemented: Phase 9.1 Engine Placeholder');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async createShipment(request: any): Promise<any> {
    throw new Error('Not implemented: Phase 9.1 Engine Placeholder');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async cancelShipment(providerShipmentId: string): Promise<boolean> {
    throw new Error('Not implemented: Phase 9.1 Engine Placeholder');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async trackShipment(providerTrackingNumber: string): Promise<any[]> {
    throw new Error('Not implemented: Phase 9.1 Engine Placeholder');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async generateLabel(providerShipmentId: string): Promise<any> {
    throw new Error('Not implemented: Phase 9.1 Engine Placeholder');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async schedulePickup(request: any): Promise<any> {
    throw new Error('Not implemented: Phase 9.1 Engine Placeholder');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async calculateRates(request: any): Promise<any> {
    throw new Error('Not implemented: Phase 9.1 Engine Placeholder');
  }
}
