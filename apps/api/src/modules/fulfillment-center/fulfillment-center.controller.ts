import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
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
import { FulfillmentCenterService } from './fulfillment-center.service';
import {
  FulfillmentQueueQueryDto,
  RecordFulfillmentQuantitiesDto,
  ReportFulfillmentShortageDto,
  TransitionFulfillmentDto,
} from './dto/fulfillment-center.dto';
import { FulfillmentShipmentHandoffDto } from '../shipping/dto/shipment-handoff.dto';

@ApiTags('Fulfillment Center')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller('fulfillment-center/stores/:storeId')
export class FulfillmentCenterController {
  constructor(private readonly service: FulfillmentCenterService) {}

  private scope(tenantId: string, storeId: string, user: any) {
    return {
      tenantId,
      storeId,
      userId: user.userId,
      membershipId: user.membershipId,
    };
  }

  @Get()
  @RequirePermissions(Permissions.FULFILLMENT_QUEUE_READ)
  @ApiOperation({ summary: 'List bounded fulfillment work' })
  list(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: FulfillmentQueueQueryDto,
  ) {
    return this.service.list(this.scope(tenantId, storeId, user), query);
  }

  @Get(':orderId')
  @RequirePermissions(Permissions.FULFILLMENT_DETAIL_READ)
  detail(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
  ) {
    return this.service.detail(this.scope(tenantId, storeId, user), orderId);
  }

  @Post(':orderId/initialize')
  @RequirePermissions(Permissions.FULFILLMENT_TRANSITION)
  initialize(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
  ) {
    return this.service.initialize(this.scope(tenantId, storeId, user), orderId);
  }

  @Post(':orderId/pick')
  @RequirePermissions(Permissions.FULFILLMENT_PICK)
  pick(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() dto: RecordFulfillmentQuantitiesDto,
  ) {
    return this.service.pick(this.scope(tenantId, storeId, user), orderId, dto);
  }

  @Post(':orderId/pack')
  @RequirePermissions(Permissions.FULFILLMENT_PACK)
  pack(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() dto: RecordFulfillmentQuantitiesDto,
  ) {
    return this.service.pack(this.scope(tenantId, storeId, user), orderId, dto);
  }

  @Post(':orderId/shortage')
  @RequirePermissions(Permissions.FULFILLMENT_SHORTAGE)
  shortage(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() dto: ReportFulfillmentShortageDto,
  ) {
    return this.service.reportShortage(this.scope(tenantId, storeId, user), orderId, dto);
  }

  @Post(':orderId/transition')
  @RequirePermissions(Permissions.FULFILLMENT_TRANSITION)
  transition(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() dto: TransitionFulfillmentDto,
  ) {
    return this.service.transition(this.scope(tenantId, storeId, user), orderId, dto);
  }

  @Post(':orderId/create-shipment')
  @RequirePermissions(Permissions.FULFILLMENT_TRANSITION, Permissions.SHIPMENTS_CREATE)
  createShipment(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() dto: FulfillmentShipmentHandoffDto,
  ) {
    return this.service.createShipment(
      this.scope(tenantId, storeId, user),
      orderId,
      dto.courierAccountId,
    );
  }
}
