import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PermissionRegistry } from '@amos/shared';
import { AuditService } from '../../audit/audit.service';

@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService
  ) {}

  async getTenantRoles(tenantId: string) {
    return this.prisma.role.findMany({ 
      where: { tenantId },
      include: { permissions: true } 
    });
  }

  async createRole(tenantId: string, userId: string, name: string, description: string, permissions: string[]) {
    // Validate that all permissions exist in the registry
    for (const perm of permissions) {
      if (!PermissionRegistry.isValid(perm)) {
        throw new BadRequestException(`Invalid permission identifier: ${perm}`);
      }
    }

    const role = await this.prisma.role.create({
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

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Roles',
      action: 'roles.create',
      entityType: 'Role',
      entityId: role.id,
      after: role,
    });

    return role;
  }

  async getRoleById(tenantId: string, roleId: string) {
    return this.prisma.role.findUniqueOrThrow({
      where: { id: roleId, tenantId },
      include: { permissions: true }
    });
  }

  async updateRole(tenantId: string, userId: string, roleId: string, name?: string, permissions?: string[], description?: string) {
    if (permissions) {
      for (const perm of permissions) {
        if (!PermissionRegistry.isValid(perm)) {
          throw new BadRequestException(`Invalid permission identifier: ${perm}`);
        }
      }
    }

    const before = await this.getRoleById(tenantId, roleId);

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

    const role = await this.prisma.role.update({
      where: { id: roleId, tenantId },
      data,
      include: { permissions: true }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Roles',
      action: 'roles.update',
      entityType: 'Role',
      entityId: role.id,
      before,
      after: role,
    });

    return role;
  }

  async deleteRole(tenantId: string, userId: string, roleId: string) {
    const before = await this.getRoleById(tenantId, roleId);

    // Delete associated permissions first
    await this.prisma.rolePermission.deleteMany({
      where: { roleId }
    });
    
    const role = await this.prisma.role.delete({
      where: { id: roleId, tenantId }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Roles',
      action: 'roles.delete',
      entityType: 'Role',
      entityId: role.id,
      before,
    });

    return role;
  }
}
