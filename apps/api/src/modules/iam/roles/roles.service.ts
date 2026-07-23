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

  async getRoleById(tenantId: string, roleId: string) {
    return this.prisma.role.findUniqueOrThrow({
      where: { id: roleId, tenantId },
      include: { permissions: true }
    });
  }

  async updateRole(tenantId: string, roleId: string, name?: string, permissions?: string[], description?: string) {
    if (permissions) {
      for (const perm of permissions) {
        if (!PermissionRegistry.isValid(perm)) {
          throw new BadRequestException(`Invalid permission identifier: ${perm}`);
        }
      }
    }

    const data: any = {};
    if (name) data.name = name;
    if (description !== undefined) data.description = description;
    
    if (permissions) {
      // Recreate permissions
      data.permissions = {
        deleteMany: {},
        create: permissions.map(permissionId => ({
          permissionId
        }))
      };
    }

    return this.prisma.role.update({
      where: { id: roleId, tenantId },
      data,
      include: { permissions: true }
    });
  }

  async deleteRole(tenantId: string, roleId: string) {
    // Delete associated permissions first
    await this.prisma.rolePermission.deleteMany({
      where: { roleId }
    });
    
    return this.prisma.role.delete({
      where: { id: roleId, tenantId }
    });
  }
}
