import { EngineCapabilities, ShippingCapability, ShippingEngineConfiguration, ShippingEngineMetadata } from './shipping-engine.types';

export abstract class ShippingEngine implements EngineCapabilities {
  protected constructor(protected readonly config: ShippingEngineConfiguration) {}

  public get engineCode(): string {
    return this.config.engineCode;
  }

  public get courierCode(): string {
    return this.config.courierCode;
  }

  public abstract get metadata(): ShippingEngineMetadata;

  public get supported(): ShippingCapability[] {
    return this.metadata.capabilities;
  }

  public hasCapability(capability: ShippingCapability): boolean {
    return this.supported.includes(capability);
  }
  
  // Placed here for architectural compliance, pending future execution integration
  public abstract getAuthStrategy(): any;

  protected buildUrl(endpoint: string): string {
    const baseUrl = this.config.baseUrl.replace(/\/$/, '');
    const path = endpoint.replace(/^\//, '');
    return `${baseUrl}/${path}`;
  }

  abstract createShipment(request: any): Promise<any>;
  abstract cancelShipment(providerShipmentId: string): Promise<boolean>;
  abstract trackShipment(providerTrackingNumber: string): Promise<any[]>;
  abstract generateLabel(providerShipmentId: string): Promise<any>;
  abstract schedulePickup(request: any): Promise<any>;
  abstract calculateRates(request: any): Promise<any>;
}
