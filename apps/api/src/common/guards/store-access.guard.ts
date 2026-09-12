import { Injectable, CanActivate, ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedRequest } from '../../modules/auth/interfaces/authenticated-request.interface';

@Injectable()
export class StoreAccessGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { user, params, query } = request;

    const candidate = params.storeId ?? query?.storeId;
    const storeId = typeof candidate === 'string' ? candidate : undefined;
    if (!storeId) {
      return true; // No explicit Store scope on this route.
    }

    if (!user) return false;

    if (user.isSuperAdmin) {
      return true;
    }

    // Check if the store actually belongs to the user's current tenant context (cross-tenant boundary check)
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { tenantId: true },
    });

    if (!store || store.tenantId !== user.tenantId) {
      throw new NotFoundException('Store not found');
    }

    const access = await this.prisma.userStoreAccess.findUnique({
      where: {
        membershipId_storeId: {
          membershipId: user.membershipId,
          storeId: storeId,
        },
      },
    });

    if (!access) {
      throw new ForbiddenException('No access to this store');
    }

    return true;
  }
}
