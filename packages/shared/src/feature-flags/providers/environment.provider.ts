import { IFeatureFlagProvider } from '../feature-flag.provider.interface';

export class EnvironmentProvider implements IFeatureFlagProvider {
  async isEnabled(flag: string): Promise<boolean> {
    const envKey = `FF_${flag.toUpperCase().replace(/-/g, '_')}`;
    return process.env[envKey] === 'true';
  }

  async isTenantEnabled(flag: string, tenantId: string): Promise<boolean> {
    const envKey = `FF_${flag.toUpperCase().replace(/-/g, '_')}_${tenantId.toUpperCase()}`;
    if (process.env[envKey] !== undefined) {
      return process.env[envKey] === 'true';
    }
    // Fallback to global
    return this.isEnabled(flag);
  }
}
