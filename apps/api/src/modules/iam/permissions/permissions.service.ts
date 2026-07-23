import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PermissionRegistry, PermissionMetadata } from '@amos/shared';

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns all available granular permissions in the system.
   */
  async getTenantPermissions(): Promise<PermissionMetadata[]> {
    return PermissionRegistry.getAllPermissions()
      .map(p => PermissionRegistry.getMetadata(p))
      .filter((m): m is PermissionMetadata => m !== undefined);
  }

  async getPermissionsForMembership(membershipId: string): Promise<string[]> {
    const membershipRoles = await this.prisma.membershipRole.findMany({
      where: { membershipId },
      include: {
        role: {
          include: {
            permissions: true,
          },
        },
      },
    });

    const permissions = new Set<string>();
    for (const mr of membershipRoles) {
      for (const rp of mr.role.permissions) {
        if (PermissionRegistry.isValid(rp.permissionId)) {
          permissions.add(rp.permissionId);
        }
      }
    }

    return Array.from(permissions);
  }

  async hasPermission(membershipId: string, requiredPermission: string): Promise<boolean> {
    const permissions = await this.getPermissionsForMembership(membershipId);
    return permissions.includes(requiredPermission);
  }
}
