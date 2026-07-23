import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissionRegistry } from '@amos/shared';

@Injectable()
export class AuthorizationService {
  private readonly logger = new Logger(AuthorizationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Evaluates whether a given membership ID satisfies the required permissions.
   * Required permissions can be either granular dots or legacy enums.
   */
  async checkPermissions(
    membershipId: string,
    isSuperAdmin: boolean,
    requiredPermissions: string[],
  ): Promise<boolean> {
    if (isSuperAdmin) {
      return true;
    }

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    // Resolve required permissions via registry (legacy values -> granular values)
    const resolvedRequired = requiredPermissions.flatMap((p) =>
      PermissionRegistry.resolve(p),
    );

    // Fetch user's effective permissions
    const effectivePermissions = await this.getEffectivePermissions(membershipId);

    // Ensure EVERY required permission is met
    return resolvedRequired.every((req) => effectivePermissions.has(req));
  }

  /**
   * Calculates the set of effective granular permissions for a membership.
   */
  async getEffectivePermissions(membershipId: string): Promise<Set<string>> {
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
        // Resolve the stored permission (which could be legacy or granular)
        const resolved = PermissionRegistry.resolve(rp.permissionId);
        for (const p of resolved) {
          permissions.add(p);
        }
      }
    }

    return permissions;
  }
}
