import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@amos/shared';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  ShipmentOperationsQueryDto,
  UpdateShipmentStatusDto,
} from './dto/shipment-operations.dto';
import {
  EligibleCourierAccountsQueryDto,
  ShipmentHandoffDto,
} from './dto/shipment-handoff.dto';
import { ShipmentHandoffService } from './shipment-handoff.service';
import { ShipmentsService } from './shipments.service';

@ApiTags('Shipment Operations')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller('stores/:storeId/shipments')
export class ShipmentOperationsController {
  constructor(
    private readonly shipmentsService: ShipmentsService,
    private readonly handoffService: ShipmentHandoffService,
  ) {}

  @Get()
  @RequirePermissions(Permissions.SHIPMENTS_READ)
  @ApiOperation({ summary: 'List bounded store-scoped shipment operations' })
  list(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: ShipmentOperationsQueryDto,
  ) {
    return this.shipmentsService.listForStore(tenantId, storeId, query);
  }

  @Get('order/:orderId')
  @RequirePermissions(Permissions.SHIPMENTS_READ)
  @ApiOperation({ summary: 'Get the latest shipment for an order in this Store' })
  getForOrder(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
  ) {
    return this.shipmentsService.getShipmentForOrderInStore(tenantId, storeId, orderId);
  }

  @Get('courier-accounts')
  @RequirePermissions(Permissions.SHIPMENTS_CREATE)
  @ApiOperation({ summary: 'List exact warehouse-scoped eligible courier accounts' })
  listCourierAccounts(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: EligibleCourierAccountsQueryDto,
  ) {
    return this.handoffService.listEligibleAccounts(tenantId, storeId, query.warehouseId);
  }

  @Post('handoff')
  @RequirePermissions(Permissions.SHIPMENTS_CREATE)
  @ApiOperation({ summary: 'Submit a READY fulfillment through an explicit courier account' })
  handoff(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') actorId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: ShipmentHandoffDto,
  ) {
    return this.handoffService.handoff(
      { tenantId, storeId, actorId },
      dto.orderId,
      dto.courierAccountId,
    );
  }

  @Patch(':shipmentId/status')
  @RequirePermissions(Permissions.SHIPMENTS_UPDATE)
  @ApiOperation({ summary: 'Apply a canonical manual status in this Store' })
  updateStatus(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') actorId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('shipmentId', new ParseUUIDPipe()) shipmentId: string,
    @Body() dto: UpdateShipmentStatusDto,
  ) {
    return this.shipmentsService.updateShipmentStatusInStore(
      tenantId,
      storeId,
      actorId,
      shipmentId,
      dto.status,
    );
  }

  @Post(':shipmentId/sync')
  @RequirePermissions(Permissions.SHIPMENTS_UPDATE)
  @ApiOperation({ summary: 'Synchronize status through the shipment courier account' })
  sync(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') actorId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('shipmentId', new ParseUUIDPipe()) shipmentId: string,
  ) {
    return this.handoffService.sync({ tenantId, storeId, actorId }, shipmentId);
  }
}
