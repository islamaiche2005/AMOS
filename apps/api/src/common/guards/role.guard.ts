import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user, tenantMembership } = context.switchToHttp().getRequest();
    
    if (!tenantMembership) {
      return user?.isSuperAdmin || false;
    }

    const membershipRoles = await this.prisma.membershipRole.findMany({
      where: { membershipId: tenantMembership.id },
      include: { role: true }
    });

    const roleNames = membershipRoles.map((mr) => mr.role?.name);
    return requiredRoles.some((role) => roleNames.includes(role));
  }
}
