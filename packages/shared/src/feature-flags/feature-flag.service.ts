import { IFeatureFlagProvider } from './feature-flag.provider.interface';

export class FeatureFlagService {
  constructor(private readonly provider: IFeatureFlagProvider) {}

  async isEnabled(flag: string): Promise<boolean> {
    return this.provider.isEnabled(flag);
  }

  async isTenantEnabled(flag: string, tenantId: string): Promise<boolean> {
    return this.provider.isTenantEnabled(flag, tenantId);
  }

  async assertEnabled(flag: string): Promise<void> {
    const enabled = await this.isEnabled(flag);
    if (!enabled) {
      throw new Error(`Feature flag ${flag} is disabled`);
    }
  }

  async assertTenantEnabled(flag: string, tenantId: string): Promise<void> {
    const enabled = await this.isTenantEnabled(flag, tenantId);
    if (!enabled) {
      throw new Error(`Feature flag ${flag} is disabled for tenant ${tenantId}`);
    }
  }
}
