import { Permission } from '../types';
import { Permissions, PermissionType } from './constants';
import { LegacyPermissionMap } from './legacy-map';
import { PermissionMetadata, PermissionsMetadata } from './metadata';

export class PermissionRegistry {
  private static readonly registry = new Set<string>(Object.values(Permissions));

  /**
   * Checks if an arbitrary string is a valid granular permission.
   */
  static isValid(permissionId: string): boolean {
    return this.registry.has(permissionId);
  }

  /**
   * Returns metadata for a valid granular permission.
   */
  static getMetadata(permissionId: string): PermissionMetadata | undefined {
    if (!this.isValid(permissionId)) return undefined;
    return PermissionsMetadata[permissionId as PermissionType];
  }

  /**
   * Returns all valid granular permissions.
   */
  static getAllPermissions(): string[] {
    return Array.from(this.registry);
  }

  /**
   * Resolves a permission requirement which may be either a new granular permission
   * or a legacy enum permission. Returns a flat array of granular permissions required.
   */
  static resolve(permissionOrLegacy: string): string[] {
    // If it's already a valid granular permission, return it.
    if (this.isValid(permissionOrLegacy)) {
      return [permissionOrLegacy];
    }
    
    // If it's a legacy permission, resolve it using the legacy map.
    const legacyKey = permissionOrLegacy as Permission;
    if (LegacyPermissionMap[legacyKey]) {
      return LegacyPermissionMap[legacyKey];
    }

    // Unknown permission
    return [];
  }

  /**
   * Returns all permission metadata grouped by module.
   */
  static getGroupedMetadata(): Record<string, PermissionMetadata[]> {
    const grouped: Record<string, PermissionMetadata[]> = {};
    
    for (const permissionId of this.registry) {
      const metadata = this.getMetadata(permissionId);
      if (metadata) {
        if (!grouped[metadata.module]) {
          grouped[metadata.module] = [];
        }
        grouped[metadata.module].push(metadata);
      }
    }
    
    return grouped;
  }
}
