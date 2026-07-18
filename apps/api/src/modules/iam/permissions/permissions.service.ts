import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves all permissions for a given membership ID.
   * Supports caching (to be expanded with Redis).
   */
  async getTenantPermissions() {
    return this.prisma.permission.findMany();
  }

  async getPermissionsForMembership(membershipId: string): Promise<string[]> {
    // Basic implementation: fetch directly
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
        permissions.add(rp.permissionId);
      }
    }

    return Array.from(permissions);
  }

  async hasPermission(membershipId: string, requiredPermission: string): Promise<boolean> {
    const permissions = await this.getPermissionsForMembership(membershipId);
    return permissions.includes(requiredPermission);
  }
}
