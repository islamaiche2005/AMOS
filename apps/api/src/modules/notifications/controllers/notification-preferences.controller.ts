import { Controller, Get, Body, Patch, Param, UseGuards } from '@nestjs/common';
import { NotificationPreferencesService } from '../services/notification-preferences.service';
import { UpdatePreferenceDto } from '../dto/preference.dto';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { RoleGuard } from '../../../common/guards/role.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { User } from '@prisma/client';

@UseGuards(AuthGuard, TenantGuard, RoleGuard)
@Controller('api/v1/notifications/preferences')
export class NotificationPreferencesController {
  constructor(private readonly preferencesService: NotificationPreferencesService) {}

  @Get('me')
  @RequirePermissions('view_own_notifications') 
  findMine(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
  ) {
    return this.preferencesService.findAll(tenantId, user.id);
  }

  @Patch('me')
  @RequirePermissions('manage_own_notifications')
  updateMine(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Body() dto: UpdatePreferenceDto,
  ) {
    return this.preferencesService.update(tenantId, user.id, dto, user);
  }

  @Get('users/:userId')
  @RequirePermissions('manage_users') 
  findAllForUser(
    @CurrentTenant() tenantId: string,
    @Param('userId') userId: string,
  ) {
    return this.preferencesService.findAll(tenantId, userId);
  }

  @Patch('users/:userId')
  @RequirePermissions('manage_users')
  updateForUser(
    @CurrentTenant() tenantId: string,
    @CurrentUser() currentUser: User,
    @Param('userId') userId: string,
    @Body() dto: UpdatePreferenceDto,
  ) {
    return this.preferencesService.update(tenantId, userId, dto, currentUser);
  }
}
