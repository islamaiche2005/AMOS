import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { randomBytes } from 'crypto';

@Injectable()
export class InvitationsService {
  constructor(private readonly prisma: PrismaService) {}

  async createInvitation(tenantId: string, email: string, roleId: string, inviterId: string) {
    // Verify role belongs to tenant
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, tenantId },
    });
    
    if (!role) {
      throw new NotFoundException('Role not found');
    }

    // Check if user is already a member
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      const membership = await this.prisma.tenantMembership.findUnique({
        where: {
          userId_tenantId: {
            tenantId,
            userId: existingUser.id,
          },
        },
      });

      if (membership) {
        throw new BadRequestException('User is already a member of this tenant');
      }
    }

    // Check if an active invitation already exists
    const existingInvitation = await this.prisma.tenantInvitation.findFirst({
      where: {
        tenantId,
        email,
        status: 'PENDING',
      },
    });

    if (existingInvitation) {
      throw new BadRequestException('An active invitation already exists for this email');
    }

    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days

    return this.prisma.tenantInvitation.create({
      data: {
        tenantId,
        email,
        roleId,
        token,
        status: 'PENDING',
        expiresAt,
        invitedById: inviterId,
      },
      include: {
        role: true,
      },
    });
  }

  async getInvitations(tenantId: string) {
    return this.prisma.tenantInvitation.findMany({
      where: { tenantId },
      include: {
        role: true,
        invitedBy: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeInvitation(tenantId: string, id: string, revokerId: string) {
    const invitation = await this.prisma.tenantInvitation.findUnique({
      where: { id },
    });

    if (!invitation || invitation.tenantId !== tenantId) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.status !== 'PENDING') {
      throw new BadRequestException(`Cannot revoke invitation with status ${invitation.status}`);
    }

    return this.prisma.tenantInvitation.update({
      where: { id },
      data: {
        status: 'REVOKED',
        revokedById: revokerId,
        revokedAt: new Date(),
      },
    });
  }
}
