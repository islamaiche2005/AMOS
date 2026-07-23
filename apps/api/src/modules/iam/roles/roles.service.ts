import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PermissionRegistry } from '@amos/shared';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async getTenantRoles(tenantId: string) {
    return this.prisma.role.findMany({ 
      where: { tenantId },
      include: { permissions: true } 
    });
  }

  async createRole(tenantId: string, name: string, description: string, permissions: string[]) {
    // Validate that all permissions exist in the registry
    for (const perm of permissions) {
      if (!PermissionRegistry.isValid(perm)) {
        throw new BadRequestException(`Invalid permission identifier: ${perm}`);
      }
    }

    return this.prisma.role.create({
      data: {
        tenantId,
        name,
        description,
        isSystem: false,
        permissions: {
          create: permissions.map(permissionId => ({
            permissionId
          }))
        }
      },
      include: {
        permissions: true
      }
    });
  }
}
