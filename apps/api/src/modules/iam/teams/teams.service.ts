import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMembers(tenantId: string) {
    const members = await this.prisma.tenantMembership.findMany({
      where: { tenantId },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        roles: {
          include: { role: true }
        },
      },
      orderBy: { joinedAt: 'desc' },
    });
    
    // Map it to have a single role and isOwner flag for the frontend MVP
    return members.map((m: any) => {
      const primaryRole = m.roles.length > 0 ? m.roles[0].role : null;
      const isOwner = m.roles.some((r: any) => r.role.name === 'OWNER');
      return {
        ...m,
        role: primaryRole,
        isOwner
      };
    });
  }

  async removeMember(tenantId: string, membershipId: string, currentUserId: string) {
    const membership = await this.prisma.tenantMembership.findUnique({
      where: { id: membershipId },
      include: { roles: { include: { role: true } } }
    });

    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membership not found');
    }

    if (membership.userId === currentUserId) {
      throw new BadRequestException('You cannot remove yourself');
    }

    const isOwner = membership.roles.some((r: any) => r.role.name === 'OWNER');
    if (isOwner) {
      // Check if they are the last owner
      const ownerCount = await this.prisma.tenantMembership.count({
        where: {
          tenantId,
          roles: {
            some: {
              role: {
                name: 'OWNER'
              }
            }
          }
        },
      });

      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot remove the last owner of the tenant');
      }
    }

    await this.prisma.tenantMembership.delete({
      where: { id: membershipId },
    });

    return { success: true };
  }
}
