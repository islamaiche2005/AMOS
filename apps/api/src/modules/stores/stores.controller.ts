import { Controller, Get, Post, Patch, Delete, Version } from '@nestjs/common';
import { StoresService } from './stores.service';

@Controller('stores')
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Version('1') @Get() async findAll() { return { message: 'Stores list — Phase 3' }; }
  @Version('1') @Get(':id') async findOne() { return { message: 'Store detail — Phase 3' }; }
  @Version('1') @Post() async create() { return { message: 'Store create — Phase 3' }; }
  @Version('1') @Patch(':id') async update() { return { message: 'Store update — Phase 3' }; }
  @Version('1') @Delete(':id') async remove() { return { message: 'Store delete — Phase 3' }; }
}
