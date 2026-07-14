import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { TenantRole, Permission } from '@amos/shared';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

@Injectable()
export class TenantsService {
  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
  ) {}

  async create(dto: CreateTenantDto, ownerUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          planId: dto.planId,
          memberships: {
            create: {
              userId: ownerUserId,
              role: TenantRole.OWNER,
            },
          },
        },
      });
      return tenant;
    });
  }

  async findById(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { plan: true },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }

  async update(tenantId: string, dto: UpdateTenantDto) {
    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: dto,
    });
  }

  async getMembers(tenantId: string) {
    return this.prisma.tenantMembership.findMany({
      where: { tenantId },
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true, avatarUrl: true },
        },
        permissions: true,
        storeAccess: true,
      },
    });
  }

  async inviteMember(tenantId: string, dto: InviteMemberDto, inviterId: string) {
    return this.prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { email: dto.email } });
      if (!user) {
        const tempPassword = crypto.randomBytes(8).toString('hex');
        const passwordHash = await bcrypt.hash(tempPassword, 12);
        user = await tx.user.create({
          data: {
            email: dto.email,
            passwordHash,
            firstName: 'Invited',
            lastName: 'User',
          },
        });
      }

      const existingMembership = await tx.tenantMembership.findUnique({
        where: { userId_tenantId: { userId: user.id, tenantId } },
      });

      if (existingMembership) {
        throw new BadRequestException('User is already a member');
      }

      return tx.tenantMembership.create({
        data: {
          userId: user.id,
          tenantId,
          role: dto.role,
          invitedBy: inviterId,
        },
      });
    });
  }

  async updateMemberRole(tenantId: string, membershipId: string, newRole: TenantRole) {
    const membership = await this.prisma.tenantMembership.findUnique({
      where: { id: membershipId },
    });

    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membership not found');
    }

    if (membership.role === TenantRole.OWNER && newRole !== TenantRole.OWNER) {
      const ownersCount = await this.prisma.tenantMembership.count({
        where: { tenantId, role: TenantRole.OWNER, isActive: true },
      });
      if (ownersCount <= 1) {
        throw new BadRequestException('Cannot demote the last owner');
      }
    }

    return this.prisma.tenantMembership.update({
      where: { id: membershipId },
      data: { role: newRole },
    });
  }

  async removeMember(tenantId: string, membershipId: string) {
    const membership = await this.prisma.tenantMembership.findUnique({
      where: { id: membershipId },
    });

    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membership not found');
    }

    if (membership.role === TenantRole.OWNER) {
      const ownersCount = await this.prisma.tenantMembership.count({
        where: { tenantId, role: TenantRole.OWNER, isActive: true },
      });
      if (ownersCount <= 1) {
        throw new BadRequestException('Cannot remove the last owner');
      }
    }

    return this.prisma.tenantMembership.update({
      where: { id: membershipId },
      data: { isActive: false },
    });
  }

  async setMemberPermissions(tenantId: string, membershipId: string, permissions: Permission[]) {
    const membership = await this.prisma.tenantMembership.findUnique({
      where: { id: membershipId },
    });

    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membership not found');
    }

    if (membership.role === TenantRole.OWNER) {
      throw new BadRequestException('Owners implicitly have all permissions');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.tenantMemberPermission.deleteMany({
        where: { membershipId },
      });

      if (permissions.length > 0) {
        await tx.tenantMemberPermission.createMany({
          data: permissions.map((p) => ({ membershipId, permission: p as any })),
        });
      }
    });
  }

  async setMemberStoreAccess(tenantId: string, membershipId: string, storeIds: string[]) {
    const membership = await this.prisma.tenantMembership.findUnique({
      where: { id: membershipId },
    });

    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membership not found');
    }

    return this.prisma.$transaction(async (tx) => {
      // Verify all stores belong to the tenant
      if (storeIds.length > 0) {
        const stores = await tx.store.findMany({
          where: { id: { in: storeIds }, tenantId },
        });
        if (stores.length !== storeIds.length) {
          throw new ForbiddenException('One or more stores do not belong to this tenant');
        }
      }

      await tx.userStoreAccess.deleteMany({
        where: { membershipId },
      });

      if (storeIds.length > 0) {
        await tx.userStoreAccess.createMany({
          data: storeIds.map((storeId) => ({ membershipId, storeId })),
        });
      }
    });
  }
}
