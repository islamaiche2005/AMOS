import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { ShipmentOperationsQueryDto } from './dto/shipment-operations.dto';
import { ShipmentsService } from './shipments.service';

@ApiTags('Shipment Operations')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller('stores/:storeId/shipments')
export class ShipmentOperationsController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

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
}
