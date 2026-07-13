import { Controller, Post, Version } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Version('1')
  @Post('login')
  async login() {
    return { message: 'Auth login endpoint — Phase 2' };
  }

  @Version('1')
  @Post('register')
  async register() {
    return { message: 'Auth register endpoint — Phase 2' };
  }

  @Version('1')
  @Post('refresh')
  async refresh() {
    return { message: 'Auth refresh endpoint — Phase 2' };
  }

  @Version('1')
  @Post('logout')
  async logout() {
    return { message: 'Auth logout endpoint — Phase 2' };
  }
}
