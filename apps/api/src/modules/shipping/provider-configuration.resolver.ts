import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ShippingProviderContext, ShippingCompany } from './interfaces/shipping-provider.interface';
import { SHIPPING_COMPANIES } from './config/shipping-companies.config';

@Injectable()
export class ProviderConfigurationResolver {
  constructor(private readonly configService: ConfigService) {}

  async resolveCompany(companyId: string): Promise<ShippingCompany> {
    const company = SHIPPING_COMPANIES.find(c => c.id === companyId.toUpperCase() || c.name.toUpperCase() === companyId.toUpperCase());
    if (!company) {
      throw new NotFoundException(`Shipping company ${companyId} not found in configuration.`);
    }
    if (!company.enabled) {
      throw new Error(`Shipping company ${companyId} is currently disabled.`);
    }
    return company;
  }

  async buildContext(tenantId: string, companyId: string): Promise<ShippingProviderContext> {
    // If companyId is 'MOCK' or 'MOCK_PROVIDER', handle it directly
    if (companyId === 'MOCK' || companyId === 'MOCK_PROVIDER') {
      return {
        tenantId,
        environment: 'SANDBOX',
        configuration: { isProduction: false, apiKey: 'mock' },
        credentials: { apiUrl: 'https://mock.com', apiToken: 'mock' }
      };
    }

    const company = await this.resolveCompany(companyId);
    
    // Simulate resolving environment (Sandbox vs Production)
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production';

    // Simulate resolving credentials from Database/Vault based on tenantId and companyId
    // In this mock, we read from ConfigService or fallback to some dummies
    const apiToken = this.configService.get<string>(`${company.id}_API_TOKEN`) || 'mock_api_token';
    const apiId = this.configService.get<string>(`${company.id}_API_ID`);
    const userGuid = this.configService.get<string>(`${company.id}_USER_GUID`);
    const configuredApiUrl = this.configService.get<string>(`${company.id}_API_URL`);

    return {
      tenantId,
      environment: isProduction ? 'PRODUCTION' : 'SANDBOX',
      configuration: {
        isProduction,
        apiKey: apiToken,
      },
      credentials: {
        apiUrl: configuredApiUrl || company.defaultApiUrl,
        apiToken,
        ...(apiId && { apiId }),
        ...(userGuid && { userGuid }),
        companyId: company.id,
        engineId: company.engine,
      }
    };
  }
}
