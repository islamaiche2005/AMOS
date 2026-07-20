import { ShippingEngine } from '../shipping-engine.base';
import { ShippingEngineConfiguration, ShippingEngineMetadata, ShippingCapability } from '../shipping-engine.types';
import { EcotrackAuthStrategy } from '../../providers/ecotrack/auth/ecotrack.auth';
import { EcotrackClient } from '../../providers/ecotrack/client/ecotrack.client';
import { EcotrackMapper } from '../../providers/ecotrack/mappers/ecotrack.mapper';
import { ShippingHttpClient } from '../../http/shipping-http.client';
import { ShipmentRequest, ShipmentResult } from '../../domain';

export class EcotrackEngine extends ShippingEngine {
  private readonly authStrategy: EcotrackAuthStrategy;
  private readonly client: EcotrackClient;
  private readonly mapper: EcotrackMapper;

  constructor(config: ShippingEngineConfiguration) {
    super(config);
    
    // TODO: Verify against official Ecotrack API.
    this.authStrategy = new EcotrackAuthStrategy(config.authentication?.['token'] || '');
    
    // TODO: Dependency Injection should supply the HttpClient in the future
    const httpClient = new ShippingHttpClient({
      baseUrl: config.baseUrl || 'https://api.ecotrack.example.com',
    });
    
    this.client = new EcotrackClient(
      httpClient,
      this.authStrategy,
    );

    this.mapper = new EcotrackMapper();
  }

  public get metadata(): ShippingEngineMetadata {
    return {
      name: 'Ecotrack Engine',
      engineVersion: '1.0.0',
      capabilities: [
        ShippingCapability.CreateShipment,
        ShippingCapability.CancelShipment,
        ShippingCapability.TrackShipment,
        ShippingCapability.PrintLabel,
        ShippingCapability.EstimatePrice,
        ShippingCapability.GetCities,
      ],
    };
  }

  public getAuthStrategy(): any {
    return this.authStrategy;
  }

  async createShipment(request: ShipmentRequest): Promise<ShipmentResult> {
    // 1. Prepare Context
    const context = {
      engineCode: this.metadata.name,
      courierCode: this.config.courierCode,
      tenantId: 'system', // TODO: Add tenant to config or pass from pipeline
    };

    // 2. Map Domain Request -> Provider DTO
    const providerRequest = this.mapper.mapToShipmentRequest(context, request);

    // 3. Execute HTTP Call
    const providerResponse = await this.client.createOrder(providerRequest);

    // 4. Map Provider DTO -> Domain Result
    return this.mapper.mapFromShipmentResult(context, providerResponse);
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
