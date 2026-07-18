import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { PermissionsService } from '../../modules/iam/permissions/permissions.service';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private permissionsService: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const { user, tenantMembership } = context.switchToHttp().getRequest();
    
    // System Admins bypass permissions, or if no membership exists, deny
    if (!tenantMembership) {
      // Allow superadmins? For now restrict to valid memberships
      return user?.isSuperAdmin || false;
    }

    const membershipPermissions = await this.permissionsService.getPermissionsForMembership(
      tenantMembership.id,
    );

    return requiredPermissions.every((permission) => membershipPermissions.includes(permission));
  }
}
