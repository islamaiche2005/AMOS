import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CSRF_EXEMPT_KEY } from '../decorators/csrf.decorator';
import { Request } from 'express';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    
    // Safe methods bypass CSRF check
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      return true;
    }

    // Check if route is explicitly exempted
    const isExempt = this.reflector.getAllAndOverride<boolean>(CSRF_EXEMPT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // console.log(`[CsrfGuard] handler: ${context.getHandler()?.name}, isExempt: ${isExempt}`);

    if (isExempt) {
      return true;
    }

    const csrfToken = request.headers['x-csrf-token'] as string;
    if (!csrfToken) {
      throw new ForbiddenException('Missing CSRF token');
    }

    const secret = this.configService.get<string>('JWT_SECRET'); // use as HMAC secret
    if (!secret) {
      throw new Error('JWT_SECRET is required for CSRF validation');
    }

    try {
      const [token, signature] = csrfToken.split('.');
      if (!token || !signature) {
        throw new ForbiddenException('Invalid CSRF token format');
      }

      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(token)
        .digest('base64url');

      if (signature !== expectedSignature) {
        throw new ForbiddenException('Invalid CSRF signature');
      }

      return true;
    } catch (_e) {
      throw new ForbiddenException('Invalid CSRF token');
    }
  }
}
