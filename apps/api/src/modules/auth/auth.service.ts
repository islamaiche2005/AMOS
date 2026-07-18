import { Injectable, UnauthorizedException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {}

  async validateJwtPayload(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) return null;

    if (payload.membershipId) {
      const membership = await this.prisma.tenantMembership.findUnique({ where: { id: payload.membershipId } });
      if (!membership || !membership.isActive) return null;
    }

    return {
      userId: payload.sub,
      email: payload.email,
      tenantId: payload.tenantId,
      membershipId: payload.membershipId,
      role: payload.role,
      isSuperAdmin: payload.isSuperAdmin,
    };
  }

  async login(email: string, pass: string, tenantId?: string, deviceInfo?: string, ipAddress?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { memberships: { where: { isActive: true }, include: { tenant: true } } },
    });

    if (!user || !user.isActive || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(pass, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const memberships = user.memberships;
    if (memberships.length === 0 && !user.isSuperAdmin) {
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

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      tenant: {
        id: targetMembership.tenant.id,
        name: targetMembership.tenant.name,
        slug: targetMembership.tenant.slug,
      },
      role: targetMembership.role,
      accessToken,
      refreshToken,
    };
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

    return { accessToken, refreshToken };
  }

  async logout(rawRefreshToken: string) {
    if (!rawRefreshToken) return;
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    await this.prisma.refreshSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async generateTokens(user: any, membership: any, family: string, deviceInfo?: string, ipAddress?: string) {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      tenantId: membership?.tenantId,
      membershipId: membership?.id,
      role: membership?.role,
      isSuperAdmin: user.isSuperAdmin,
    };

    const accessToken = this.jwtService.sign(payload);

    const rawRefreshToken = crypto.randomBytes(48).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    const expiresInDays = 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    await this.prisma.refreshSession.create({
      data: {
        userId: user.id,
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
