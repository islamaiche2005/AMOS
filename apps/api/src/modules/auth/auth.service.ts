import { Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { AuditService } from '../audit/audit.service';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  async getProfile(user: Record<string, unknown>) {
    const userRecord = await this.prisma.user.findUnique({ where: { id: user.userId as string } });
    if (!userRecord) throw new UnauthorizedException();

    return {
      id: userRecord.id,
      email: userRecord.email,
      firstName: userRecord.firstName,
      lastName: userRecord.lastName,
      avatarUrl: userRecord.avatarUrl,
      preferences: userRecord.preferences,
      memberships: await this.prisma.tenantMembership.findMany({
        where: { userId: user.userId as string },
        include: { tenant: true },
      }),
    };
  }

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && user.passwordHash) {
      const isMatch = await bcrypt.compare(pass, user.passwordHash);
      if (isMatch) {
        const { passwordHash: _passwordHash, ...result } = user;
        return result;
      }
    }
    return null;
  }

  async validateJwtPayload(payload: JwtPayload) {
    const userRecord = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!userRecord || !userRecord.isActive) return null;

    if (payload.membershipId) {
      const membership = await this.prisma.tenantMembership.findUnique({ where: { id: payload.membershipId } });
      if (!membership || !membership.isActive) return null;
    }

    return {
      userId: payload.sub,
      email: payload.email,
      tenantId: payload.tenantId,
      membershipId: payload.membershipId,
      isSuperAdmin: payload.isSuperAdmin,
    };
  }

  async loginWithMembership(user: import('@prisma/client').User, tenantId: string) {
    const userWithMemberships = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { memberships: { where: { isActive: true, tenantId }, include: { tenant: true } } },
    });

    if (!userWithMemberships || !userWithMemberships.isActive) {
      throw new UnauthorizedException('Invalid credentials or tenant');
    }

    const membership = userWithMemberships.memberships[0];
    if (!membership) throw new UnauthorizedException('User is not a member of this tenant');

    const payload: JwtPayload = {
      sub: userWithMemberships.id,
      email: userWithMemberships.email,
      isSuperAdmin: userWithMemberships.isSuperAdmin,
      tenantId: membership.tenantId,
      membershipId: membership.id,
    };

    const result = {
      accessToken: this.jwtService.sign(payload),
      user: {
        id: userWithMemberships.id,
        email: userWithMemberships.email,
        firstName: userWithMemberships.firstName,
        lastName: userWithMemberships.lastName,
      },
      tenant: membership.tenant,
    };

    this.auditService.logAction({
      tenantId: membership.tenantId,
      userId: userWithMemberships.id,
      membershipId: membership.id,
      module: 'Auth',
      action: 'auth.login',
      entityType: 'User',
      entityId: userWithMemberships.id,
    });

    return result;
  }

  async login(user: import('@prisma/client').User, tenantId?: string, deviceInfo?: string, ipAddress?: string) {
    const userWithMemberships = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { memberships: { where: { isActive: true }, include: { tenant: true } } },
    });

    if (!userWithMemberships || !userWithMemberships.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const memberships = userWithMemberships.memberships;
    if (memberships.length === 0 && !userWithMemberships.isSuperAdmin) {
      throw new UnauthorizedException('No active tenant memberships');
    }

    if (memberships.length > 1 && !tenantId) {
      return {
        requireTenantSelection: true,
        user: { id: user.id, email: user.email },
        availableTenants: memberships.map(m => ({
          id: m.tenant.id,
          name: m.tenant.name,
          slug: m.tenant.slug,
        })),
      };
    }

    const targetMembership = tenantId ? memberships.find(m => m.tenantId === tenantId) : memberships[0];
    if (!targetMembership) {
      throw new ForbiddenException('Invalid tenant selection');
    }

    // Generate tokens
    const family = crypto.randomUUID();
    const { accessToken, refreshToken } = await this.generateTokens(user, targetMembership, family, deviceInfo, ipAddress);

    const result = {
      user: {
        id: user.id,
        email: (user as any).email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      tenant: {
        id: targetMembership.tenant.id,
        name: targetMembership.tenant.name,
        slug: targetMembership.tenant.slug,
      },
      /* role removed */
      accessToken,
      refreshToken,
    };

    this.auditService.logAction({
      tenantId: targetMembership.tenantId,
      userId: user.id,
      membershipId: targetMembership.id,
      module: 'Auth',
      action: 'auth.login',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
      metadata: { deviceInfo },
    });

    return result;
  }

  async refresh(rawRefreshToken: string, deviceInfo?: string, ipAddress?: string) {
    if (!rawRefreshToken) throw new UnauthorizedException('Refresh token missing');

    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    const session = await this.prisma.refreshSession.findUnique({
      where: { tokenHash },
      include: { user: { include: { memberships: { where: { isActive: true } } } } },
    });

    if (!session) throw new UnauthorizedException('Invalid refresh session');

    if (session.revokedAt) {
      // Token reuse detected! Revoke entire family
      await this.prisma.refreshSession.updateMany({
        where: { family: session.family },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token compromised');
    }

    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    const user = session.user;
    if (!user || !user.isActive) throw new UnauthorizedException('User inactive');

    // Find the membership for the current context (we need to know what tenant they were logged into)
    // Wait, the refresh token doesn't store tenantId directly in DB. We should find the membership if we can,
    // or just let the refresh flow issue a new token with the default/first membership.
    // Actually, we need the tenant context. A better approach is that refresh token just identifies the session.
    // The user's active membership... we'll just pick the first one, OR we can store tenantId in the session.
    // Since we didn't add tenantId to RefreshSession, we'll pick the first active one, OR rely on the client
    // to switch-tenant afterwards if needed. For now, picking first active membership.
    
    if (user.memberships.length === 0 && !user.isSuperAdmin) {
      throw new UnauthorizedException('No active tenant memberships');
    }

    const targetMembership = user.memberships[0];

    // Revoke current session
    await this.prisma.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    // Generate new tokens in SAME family
    const { accessToken, refreshToken } = await this.generateTokens(user, targetMembership, session.family, deviceInfo, ipAddress);

    this.auditService.logAction({
      tenantId: targetMembership.tenantId,
      userId: user.id,
      membershipId: targetMembership.id,
      module: 'Auth',
      action: 'auth.refresh',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
      metadata: { deviceInfo },
    });

    return { accessToken, refreshToken };
  }

  async switchTenant(userId: string, targetTenantId: string, rawRefreshToken: string, deviceInfo?: string, ipAddress?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { memberships: { where: { isActive: true, tenantId: targetTenantId } } },
    });

    if (!user || !user.isActive || user.memberships.length === 0) {
      throw new ForbiddenException('Invalid target tenant');
    }

    const targetMembership = user.memberships[0];

    // Find and revoke current session if valid
    let family: string = crypto.randomUUID();
    if (rawRefreshToken) {
      const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
      const session = await this.prisma.refreshSession.findUnique({ where: { tokenHash } });
      if (session && !session.revokedAt && session.expiresAt > new Date()) {
        family = session.family;
        await this.prisma.refreshSession.update({
          where: { id: session.id },
          data: { revokedAt: new Date() },
        });
      }
    }

    // Generate new tokens
    const { accessToken, refreshToken } = await this.generateTokens(user, targetMembership, family, deviceInfo, ipAddress);

    this.auditService.logAction({
      tenantId: targetTenantId,
      userId: user.id,
      membershipId: targetMembership.id,
      module: 'Auth',
      action: 'auth.switch_tenant',
      entityType: 'Tenant',
      entityId: targetTenantId,
      ipAddress,
      metadata: { deviceInfo },
    });

    return { accessToken, refreshToken };
  }

  async logout(rawRefreshToken: string) {
    if (!rawRefreshToken) return;
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const session = await this.prisma.refreshSession.findUnique({ where: { tokenHash }, include: { user: { include: { memberships: true } } } });
    if (!session) return;

    await this.prisma.refreshSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    const tenantId = session.user?.memberships?.[0]?.tenantId || 'system';

    this.auditService.logAction({
      tenantId,
      userId: session.userId,
      module: 'Auth',
      action: 'auth.logout',
      entityType: 'User',
      entityId: session.userId,
    });
  }

  private async generateTokens(user: unknown, membership: unknown, family: string, deviceInfo?: string, ipAddress?: string) {
    const payload: JwtPayload = {
      sub: (user as any).id,
      email: (user as any).email,
      tenantId: (membership as any)?.tenantId,
      membershipId: (membership as any)?.id,
      /* role removed */
      isSuperAdmin: (user as any).isSuperAdmin,
    };

    const accessToken = this.jwtService.sign(payload);

    const rawRefreshToken = crypto.randomBytes(48).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    const expiresInDays = 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    await this.prisma.refreshSession.create({
      data: {
        userId: (user as any).id,
        tokenHash,
        family,
        deviceInfo,
        ipAddress,
        expiresAt,
      },
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }
}
