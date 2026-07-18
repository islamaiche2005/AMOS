import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards } from '@nestjs/common';
import { TagsService } from './tags.service';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { AuthGuard } from '../../../common/guards/auth.guard';

@Controller('tags')
@UseGuards(AuthGuard)
export class TagsController {
  constructor(private readonly service: TagsService) {}

  @Post()
  create(@CurrentTenant() tenantId: string, @Body() dto: Record<string, unknown>) {
    return this.service.create(tenantId, dto);
  }

  @Get()
  findAll(@CurrentTenant() tenantId: string, @Query() query: Record<string, unknown>) {
    return this.service.findAll(tenantId, query);
  }

  @Get(':id')
  findOne(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.service.findOne(tenantId, id);
  }

  @Patch(':id')
  update(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: Record<string, unknown>) {
    return this.service.update(tenantId, id, dto);
  }

  @Delete(':id')
  remove(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.service.remove(tenantId, id);
  }
}
