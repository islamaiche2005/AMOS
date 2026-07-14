import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { Permission, TenantRole } from '@amos/shared';
import { AuthenticatedRequest } from '../../modules/auth/interfaces/authenticated-request.interface';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!user) {
      return false;
    }

    if (user.isSuperAdmin) {
      return true;
    }

    if (user.role === TenantRole.OWNER) {
      return true;
    }

    const memberPermissions = await this.prisma.tenantMemberPermission.findMany({
      where: { membershipId: user.membershipId },
      select: { permission: true },
    });

    const userPerms = memberPermissions.map((mp) => mp.permission as any);

    const hasAllRequired = requiredPermissions.every((perm) => userPerms.includes(perm as any));
    
    if (!hasAllRequired) {
      throw new ForbiddenException('Insufficient specific permissions');
    }

    return true;
  }
}
