import { Controller, Post, Body, Req, Res, Get,  UnauthorizedException } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { SwitchTenantDto } from './dto/switch-tenant.dto';
import { ConfigService } from '@nestjs/config';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CsrfExempt } from '../../common/decorators/csrf.decorator';
import * as crypto from 'crypto';
import { UseGuards } from '@nestjs/common';
import { LocalAuthGuard } from './guards/local-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private configService: ConfigService,
  ) {}

  @Public()
  @CsrfExempt()
  @UseGuards(LocalAuthGuard)
  @Post('login')
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request & { user?: any },
    @Res({ passthrough: true }) res: Response,
  ) {
    const deviceInfo = req.headers['user-agent'];
    const ipAddress = req.ip;

    const result = await this.authService.login(
      req.user,
      loginDto.tenantId,
      deviceInfo,
      ipAddress,
    );

    if ('requireTenantSelection' in result) {
      return result;
    }

    this.setAuthCookies(res, result.accessToken as string, result.refreshToken as string);

    return {
      user: result.user,
      tenant: result.tenant,
    };
  }

  @Public()
  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefreshToken = req.cookies['amos-refresh-token'];
    if (!rawRefreshToken) {
      throw new UnauthorizedException('No refresh token provided');
    }

    const deviceInfo = req.headers['user-agent'];
    const ipAddress = req.ip;

    const { accessToken, refreshToken } = await this.authService.refresh(rawRefreshToken, deviceInfo, ipAddress);

    this.setAuthCookies(res, accessToken, refreshToken);
    return { status: 'ok' };
  }

  @Post('logout')
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefreshToken = req.cookies['amos-refresh-token'];
    await this.authService.logout(rawRefreshToken);

    res.cookie('amos-access-token', '', { maxAge: 0 });
    res.cookie('amos-refresh-token', '', { maxAge: 0 });

    return { status: 'logged out' };
  }

  @Get('me')
  getProfile(@CurrentUser() user: Record<string, unknown>) {
    return user;
  }

  @Post('switch-tenant')
  async switchTenant(
    @Body() dto: SwitchTenantDto,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefreshToken = req.cookies['amos-refresh-token'];
    const deviceInfo = req.headers['user-agent'];
    const ipAddress = req.ip;

    const { accessToken, refreshToken } = await this.authService.switchTenant(
      req.user.userId,
      dto.tenantId,
      rawRefreshToken,
      deviceInfo,
      ipAddress,
    );

    this.setAuthCookies(res, accessToken, refreshToken);
    return { status: 'switched' };
  }

  @Public()
  @Get('csrf')
  getCsrfToken(@Req() _req: Request) {
    // Generate a secure CSRF token tied to the session or random
    const token = crypto.randomBytes(32).toString('base64url');
    const secret = this.configService.get<string>('JWT_SECRET');
    if (!secret) throw new Error('JWT_SECRET missing');

    const signature = crypto
      .createHmac('sha256', secret)
      .update(token)
      .digest('base64url');

    return { csrfToken: `${token}.${signature}` };
  }

  private setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
    const isProduction = this.configService.get('NODE_ENV') === 'production';
    
    res.cookie('amos-access-token', accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60 * 1000, // 15 minutes
    });

    res.cookie('amos-refresh-token', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/api/v1/auth', // scoped to auth routes
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
  }
}
