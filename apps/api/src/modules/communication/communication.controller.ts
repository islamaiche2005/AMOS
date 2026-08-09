import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { CommunicationService } from './communication.service';
import { PreviewMessageDto, BulkPreviewMessageDto, MarkNotifiedDto, BulkMarkNotifiedDto } from './dto/communication.dto';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Communication')
@ApiBearerAuth()
@Controller('communication')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class CommunicationController {
  constructor(private readonly communicationService: CommunicationService) {}

  @Get('delayed-orders')
  @RequirePermissions(Permissions.ORDERS_READ) // or COMMUNICATION_READ if created, reusing orders for MVP
  async getDelayedOrders(
    @CurrentUser() user: Record<string, unknown>,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ) {
    const limit = limitStr ? parseInt(limitStr, 10) : 50;
    const offset = offsetStr ? parseInt(offsetStr, 10) : 0;
    return this.communicationService.getDelayedOrders(user.tenantId as string, limit, offset);
  }

  @Post('delayed-orders/:orderId/preview')
  @RequirePermissions(Permissions.ORDERS_READ)
  async previewMessage(
    @CurrentUser() user: Record<string, unknown>,
    @Param('orderId') orderId: string,
    @Body() dto: PreviewMessageDto,
  ) {
    return this.communicationService.previewMessage(user.tenantId as string, orderId, dto.templateId);
  }

  @Post('delayed-orders/bulk-preview')
  @RequirePermissions(Permissions.ORDERS_READ)
  async bulkPreviewMessage(
    @CurrentUser() user: Record<string, unknown>,
    @Body() dto: BulkPreviewMessageDto,
  ) {
    const results = await Promise.allSettled(
      dto.orderIds.map(orderId => this.communicationService.previewMessage(user.tenantId as string, orderId, dto.templateId))
    );
    
    return results.map((result, index) => ({
      orderId: dto.orderIds[index],
      status: result.status,
      data: result.status === 'fulfilled' ? result.value : null,
      error: result.status === 'rejected' ? (result.reason as Error).message : null,
    }));
  }

  @Post('delayed-orders/:orderId/mark-notified')
  @RequirePermissions(Permissions.ORDERS_UPDATE)
  async markNotified(
    @CurrentUser() user: Record<string, unknown>,
    @Param('orderId') orderId: string,
    @Body() dto: MarkNotifiedDto,
  ) {
    return this.communicationService.markNotified(user.tenantId as string, user.userId as string, orderId, dto.templateId, dto.force);
  }

  @Post('delayed-orders/bulk-mark-notified')
  @RequirePermissions(Permissions.ORDERS_UPDATE)
  async bulkMarkNotified(
    @CurrentUser() user: Record<string, unknown>,
    @Body() dto: BulkMarkNotifiedDto,
  ) {
    const results = await Promise.allSettled(
      dto.orderIds.map(orderId => this.communicationService.markNotified(user.tenantId as string, user.userId as string, orderId, dto.templateId, dto.force))
    );
    
    return results.map((result, index) => ({
      orderId: dto.orderIds[index],
      status: result.status,
      data: result.status === 'fulfilled' ? result.value : null,
      error: result.status === 'rejected' ? (result.reason as Error).message : null,
    }));
  }
}
