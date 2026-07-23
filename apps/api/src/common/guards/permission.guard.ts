import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { AuthorizationService } from '../../modules/iam/authorization.service';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private authorizationService: AuthorizationService,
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
    const isSuperAdmin = user?.isSuperAdmin || false;

    if (!tenantMembership && !isSuperAdmin) {
      return false;
    }

    return this.authorizationService.checkPermissions(
      tenantMembership?.id,
      isSuperAdmin,
      requiredPermissions,
    );
  }
}
