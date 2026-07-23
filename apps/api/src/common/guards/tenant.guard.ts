import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedRequest } from '../../modules/auth/interfaces/authenticated-request.interface';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user) {
      return true; // handled by AuthGuard
    }

    if (user.isSuperAdmin) {
      const headerTenantId = request.headers['x-tenant-id'] as string;
      if (headerTenantId) {
        request.user.tenantId = headerTenantId;
        return true;
      }
      // SUPER_ADMIN without explicit header needs to specify one, but we might allow it for platform routes
      // if they don't provide a tenant context.
      return true; 
    }

    if (!user.tenantId || !user.membershipId) {
      throw new ForbiddenException('Tenant context missing');
    }

    const membership = await this.prisma.tenantMembership.findUnique({
      where: { id: user.membershipId },
    });

    if (!membership || !membership.isActive || membership.tenantId !== user.tenantId) {
      throw new ForbiddenException('Invalid or inactive tenant membership');
    }

    (request as any).tenantMembership = membership;

    return true;
  }
}
