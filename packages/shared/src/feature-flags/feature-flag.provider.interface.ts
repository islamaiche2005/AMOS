export interface IFeatureFlagProvider {
  isEnabled(flag: string): Promise<boolean>;
  isTenantEnabled(flag: string, tenantId: string): Promise<boolean>;
}
