import { IFeatureFlagProvider } from '../feature-flag.provider.interface';

export class MemoryProvider implements IFeatureFlagProvider {
  private globalFlags = new Map<string, boolean>();
  private tenantFlags = new Map<string, Map<string, boolean>>();

  setFlag(flag: string, enabled: boolean): void {
    this.globalFlags.set(flag, enabled);
  }

  setTenantFlag(flag: string, tenantId: string, enabled: boolean): void {
    if (!this.tenantFlags.has(tenantId)) {
      this.tenantFlags.set(tenantId, new Map());
    }
    this.tenantFlags.get(tenantId)!.set(flag, enabled);
  }

  async isEnabled(flag: string): Promise<boolean> {
    return this.globalFlags.get(flag) ?? false;
  }

  async isTenantEnabled(flag: string, tenantId: string): Promise<boolean> {
    const tenantMap = this.tenantFlags.get(tenantId);
    if (tenantMap && tenantMap.has(flag)) {
      return tenantMap.get(flag)!;
    }
    return this.isEnabled(flag);
  }
}
