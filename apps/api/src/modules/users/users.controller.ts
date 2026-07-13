import { Controller, Get, Post, Patch, Version } from '@nestjs/common';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Version('1') @Get('me') async getProfile() { return { message: 'User profile — Phase 2' }; }
  @Version('1') @Get() async findAll() { return { message: 'Users list — Phase 2' }; }
  @Version('1') @Post() async create() { return { message: 'User create — Phase 2' }; }
  @Version('1') @Patch(':id') async update() { return { message: 'User update — Phase 2' }; }
}
