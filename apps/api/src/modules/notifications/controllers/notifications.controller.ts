import { Controller, Get, Post, Patch, Param, UseGuards, Query } from '@nestjs/common';
import { NotificationsService } from '../services/notifications.service';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { RoleGuard } from '../../../common/guards/role.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { User } from '@prisma/client';

@UseGuards(AuthGuard, TenantGuard, RoleGuard)
@Controller('api/v1/notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('me')
  @RequirePermissions('view_own_notifications') 
  getMyNotifications(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    return this.notificationsService.getMyNotifications(tenantId, user.id, take ? parseInt(take) : 50, skip ? parseInt(skip) : 0);
  }

  @Get('me/unread-count')
  @RequirePermissions('view_own_notifications')
  getUnreadCount(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
  ) {
    return this.notificationsService.getUnreadCount(tenantId, user.id);
  }

  @Patch('me/:id/read')
  @RequirePermissions('manage_own_notifications')
  markAsRead(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    return this.notificationsService.markAsRead(tenantId, user.id, id);
  }

  @Patch('me/read-all')
  @RequirePermissions('manage_own_notifications')
  markAllAsRead(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
  ) {
    return this.notificationsService.markAllAsRead(tenantId, user.id);
  }

  @Post(':id/resend')
  @RequirePermissions('manage_notifications') 
  resendNotification(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    return this.notificationsService.resendNotification(tenantId, id, user);
  }

  @Post('deliveries/:id/retry')
  @RequirePermissions('manage_notifications') 
  retryDelivery(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Query('type') type: 'user' | 'webhook',
  ) {
    return this.notificationsService.retryDelivery(tenantId, id, type || 'user', user);
  }
}
