import { Controller, Get, Post, Param, Body, Query, UseGuards, NotImplementedException } from '@nestjs/common';
import { ShipmentsService } from './shipments.service';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { StoreAccessGuard } from '../../../common/guards/store-access.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Permission } from '@amos/shared';
import { ListShippingDto } from '../dto/list-shipping.dto';
import { TransitionShipmentDto } from '../dto/transition-shipment.dto';

@Controller('stores/:storeId')
@UseGuards(TenantGuard, StoreAccessGuard)
export class ShipmentsController {
  @Get('orders/:orderId/shipments')
  @RequirePermissions(Permission.SHIPMENTS_VIEW)
  async getByOrder(@CurrentTenant() _tenantId: string, @Param('storeId') _storeId: string, @Param('orderId') _orderId: string) {
    // Assuming findAll can filter by orderId if we had it, but here we just return not found or a dummy.
    // Wait, let's check what the service supports. The service has no findByOrder.
    throw new NotImplementedException();
  }

  @Get('shipments/:shipmentId/history')
  @RequirePermissions(Permission.SHIPMENTS_VIEW)
  async getHistory(@CurrentTenant() tenantId: string, @Param('storeId') storeId: string, @Param('shipmentId') shipmentId: string) {
    const shipment = await this.service.findOne(tenantId, storeId, shipmentId);
    return { data: shipment.statusHistory || [] };
  }

  constructor(private readonly service: ShipmentsService) {}

  @Get('shipments')
  @RequirePermissions(Permission.SHIPMENTS_VIEW)
  findAll(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Query() query: ListShippingDto
  ) {
    return this.service.findAll(tenantId, storeId, query);
  }

  @Get('shipments/:shipmentId')
  @RequirePermissions(Permission.SHIPMENTS_VIEW)
  findOne(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('shipmentId') id: string
  ) {
    return this.service.findOne(tenantId as string, storeId as string, id);
  }

  @Post('orders/:orderId/shipments')
  @RequirePermissions(Permission.SHIPMENTS_CREATE)
  create(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('orderId') orderId: string,
    @CurrentUser() user: Record<string, unknown>) {
    return this.service.create(tenantId as string, storeId as string, orderId as string, user.membershipId as string);
  }

  @Post('shipments/:shipmentId/transition')
  @RequirePermissions(Permission.SHIPMENTS_UPDATE_STATUS)
  transition(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('shipmentId') id: string,
    @Body() dto: TransitionShipmentDto,
    @CurrentUser() user: Record<string, unknown>) {
    return this.service.transition(tenantId as string, storeId as string, id, dto, user.membershipId as string);
  }
}
