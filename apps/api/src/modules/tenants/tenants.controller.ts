import { Controller, Get, Post, Patch, Version } from '@nestjs/common';
import { TenantsService } from './tenants.service';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Version('1') @Get() async findAll() { return { message: 'Tenants list — Phase 2' }; }
  @Version('1') @Get(':id') async findOne() { return { message: 'Tenant detail — Phase 2' }; }
  @Version('1') @Post() async create() { return { message: 'Tenant create — Phase 2' }; }
  @Version('1') @Patch(':id') async update() { return { message: 'Tenant update — Phase 2' }; }
}
