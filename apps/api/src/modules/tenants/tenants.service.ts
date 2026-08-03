import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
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
          memberships: {
            create: {
              userId: ownerUserId,
              // role: TenantRole.OWNER, // Role assignment moved to IAM module (MembershipRole)
            },
          },
          subscription: {
            create: {
              planVersionId: dto.planVersionId,
              status: 'TRIALING',
              currentPeriodStart: new Date(),
              currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days trial
            }
          }
        },
      });
      // TODO: Assign the OWNER role using RolesService or IAM Event
      return tenant;
    });
  }

  async findById(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { subscription: { include: { planVersion: { include: { plan: true } } } } },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }

  async update(tenantId: string, dto: UpdateTenantDto) {
    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: dto as any,
    });
  }

  async getMembers(tenantId: string) {
    return this.prisma.tenantMembership.findMany({
      where: { tenantId },
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true, avatarUrl: true },
        },
        roles: true,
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
          invitedBy: inviterId,
        },
      });
    });
  }

  // Role and Permission management methods are moved to IAM modules (roles.service.ts / permissions.service.ts)
  // These are kept as stubs for compilation until routes are fully migrated.
  
  async updateMemberRole(_tenantId: string, _membershipId: string, _newRole: string) {
    throw new BadRequestException('Use IAM module to manage roles');
  }

  async removeMember(tenantId: string, membershipId: string) {
    const membership = await this.prisma.tenantMembership.findUnique({
      where: { id: membershipId },
      include: { roles: true },
    });

    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membership not found');
    }

    // Checking if they are the last owner needs to be done via IAM module now.
    // For now we just deactivate.
    return this.prisma.tenantMembership.update({
      where: { id: membershipId },
      data: { isActive: false },
    });
  }

  async setMemberPermissions(_tenantId: string, _membershipId: string, _permissions: string[]) {
    throw new BadRequestException('Permissions are now derived from Roles. Assign a role instead.');
  }

  async setMemberStoreAccess(tenantId: string, membershipId: string, storeIds: string[]) {
    const membership = await this.prisma.tenantMembership.findUnique({
      where: { id: membershipId },
    });

    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membership not found');
    }

    return this.prisma.$transaction(async (tx) => {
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
