import { Controller, Get, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ShipmentsService } from './shipments.service';

import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '@amos/shared';
import { ShipmentStatus } from '@prisma/client';

@ApiTags('Shipments')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard)
@Controller({ version: '1', path: 'shipments' })
export class ShipmentsController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

  @Get('order/:orderId')
  @RequirePermissions(Permissions.SHIPMENTS_READ)
  async getShipmentForOrder(
    @CurrentUser('tenantId') tenantId: string,
    @Param('orderId') orderId: string,
  ) {
    return this.shipmentsService.getShipmentForOrder(tenantId, orderId);
  }

  @Patch(':id/status')
  @RequirePermissions(Permissions.SHIPMENTS_UPDATE)
  async updateShipmentStatus(
    @CurrentUser('tenantId') tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('id') shipmentId: string,
    @Body('status') status: ShipmentStatus,
  ) {
    return this.shipmentsService.updateShipmentStatusManually(tenantId, userId, shipmentId, status);
  }
}
