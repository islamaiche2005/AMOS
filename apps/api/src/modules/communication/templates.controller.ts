import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { NotificationTemplatesService } from '../notifications/services/notification-templates.service';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreateTemplateDto, UpdateTemplateDto } from '../notifications/dto/template.dto';
import { User } from '@prisma/client';

@ApiTags('Communication Templates')
@ApiBearerAuth()
@Controller('communication/templates')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class CommunicationTemplatesController {
  constructor(private readonly templatesService: NotificationTemplatesService) {}

  @Get()
  @RequirePermissions(Permissions.SETTINGS_READ)
  async findAll(@CurrentUser() user: Record<string, unknown>) {
    const templates = await this.templatesService.findAll(user.tenantId as string);
    // Filter to only return communication templates (e.g. whatsapp., sms.) if needed
    // For MVP, returning all templates is fine or filtering by code starting with whatsapp/sms
    return templates.filter((t: any) => t.code.startsWith('whatsapp') || t.code.startsWith('sms'));
  }

  @Post()
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async create(
    @CurrentUser() user: Record<string, unknown>,
    @Body() dto: CreateTemplateDto,
  ) {
    // Force WEBHOOK channel for custom communication templates if not specified
    if (!dto.channel) dto.channel = 'WEBHOOK';
    return this.templatesService.create(user.tenantId as string, dto, user as unknown as User);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async update(
    @CurrentUser() user: Record<string, unknown>,
    @Param('id') id: string,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.templatesService.update(user.tenantId as string, id, dto, user as unknown as User);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async remove(
    @CurrentUser() user: Record<string, unknown>,
    @Param('id') id: string,
  ) {
    return this.templatesService.remove(user.tenantId as string, id, user as unknown as User);
  }
}
