import { Controller, Post, Param, Body, Headers, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ShipmentsService } from './shipments.service';

@ApiTags('Shipments')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard)
@Controller({ version: '1', path: 'shipments' })
export class ShipmentsController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

  @Post('/order/:orderId')
  async createShipment(
    @Headers('x-tenant-id') tenantId: string,
    @Param('orderId') orderId: string,
    @Body('providerId') providerId?: string,
  ) {
    const shipment = await this.shipmentsService.createShipmentForOrder(tenantId, orderId, providerId);
    return shipment;
  }

  @Post('/:id/sync')
  async syncShipment(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') shipmentId: string,
  ) {
    const result = await this.shipmentsService.syncShipmentStatus(tenantId, shipmentId);
    return result;
  }
}
