import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProviderConfiguration, ShippingProviderContext } from './interfaces/shipping-provider.interface';

@Injectable()
export class ProviderConfigurationResolver {
  constructor(private readonly configService: ConfigService) {}

  async resolveConfiguration(tenantId: string, providerId: string): Promise<ProviderConfiguration> {
    // In the future, this will look up tenant-specific configurations from the database or vault.
    // For now, we simulate fetching from ConfigService or using mock values.
    
    // Simulate resolving environment (Sandbox vs Production)
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production';

    // Simulate resolving credentials
    const apiKey = this.configService.get<string>(`${providerId.toUpperCase()}_API_KEY`) || 'mock_api_key';
    const apiSecret = this.configService.get<string>(`${providerId.toUpperCase()}_API_SECRET`);
    const baseUrl = this.configService.get<string>(`${providerId.toUpperCase()}_BASE_URL`);

    return {
      isProduction,
      apiKey,
      apiSecret,
      baseUrl,
    };
  }

  async buildContext(tenantId: string, providerId: string): Promise<ShippingProviderContext> {
    const configuration = await this.resolveConfiguration(tenantId, providerId);
    
    return {
      tenantId,
      environment: configuration.isProduction ? 'PRODUCTION' : 'SANDBOX',
      configuration,
      credentials: {
        apiKey: configuration.apiKey,
        ...(configuration.apiSecret && { apiSecret: configuration.apiSecret })
      }
    };
  }
}
