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
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import {
  CreateReturnDto,
  InspectReturnDto,
  ReceiveReturnDto,
  ReturnActionNoteDto,
  ReturnOperationsQueryDto,
} from './dto/return-operations.dto';
import { ReturnOperationsService } from './return-operations.service';

@ApiTags('Return Operations')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller('stores/:storeId/returns')
export class ReturnOperationsController {
  constructor(private readonly service: ReturnOperationsService) {}

  private scope(tenantId: string, storeId: string, user: any) {
    return {
      tenantId,
      storeId,
      userId: user.userId,
      membershipId: user.membershipId,
    };
  }

  @Get()
  @RequirePermissions(Permissions.RETURNS_READ)
  @ApiOperation({ summary: 'List bounded return cases for an explicit store' })
  list(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: ReturnOperationsQueryDto,
  ) {
    return this.service.list(this.scope(tenantId, storeId, user), query);
  }

  @Post()
  @RequirePermissions(Permissions.RETURNS_MANAGE)
  @ApiOperation({ summary: 'Create a return case from canonical order and shipment evidence' })
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: CreateReturnDto,
  ) {
    return this.service.create(this.scope(tenantId, storeId, user), dto);
  }

  @Get(':returnId')
  @RequirePermissions(Permissions.RETURNS_READ)
  detail(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('returnId', new ParseUUIDPipe()) returnId: string,
  ) {
    return this.service.detail(this.scope(tenantId, storeId, user), returnId);
  }

  @Post(':returnId/transit')
  @RequirePermissions(Permissions.RETURNS_MANAGE)
  markInTransit(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('returnId', new ParseUUIDPipe()) returnId: string,
    @Body() dto: ReturnActionNoteDto,
  ) {
    return this.service.markInTransit(this.scope(tenantId, storeId, user), returnId, dto);
  }

  @Post(':returnId/receive')
  @RequirePermissions(Permissions.RETURNS_RECEIVE)
  @ApiOperation({ summary: 'Receive a complete return into a scoped non-sellable warehouse bucket' })
  receive(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('returnId', new ParseUUIDPipe()) returnId: string,
    @Body() dto: ReceiveReturnDto,
  ) {
    return this.service.receive(this.scope(tenantId, storeId, user), returnId, dto);
  }

  @Post(':returnId/inspect')
  @RequirePermissions(Permissions.RETURNS_INSPECT)
  @ApiOperation({ summary: 'Inspect all return items and atomically reclassify inventory' })
  inspect(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('returnId', new ParseUUIDPipe()) returnId: string,
    @Body() dto: InspectReturnDto,
  ) {
    return this.service.inspect(this.scope(tenantId, storeId, user), returnId, dto);
  }

  @Post(':returnId/close')
  @RequirePermissions(Permissions.RETURNS_MANAGE)
  close(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('returnId', new ParseUUIDPipe()) returnId: string,
    @Body() dto: ReturnActionNoteDto,
  ) {
    return this.service.close(this.scope(tenantId, storeId, user), returnId, dto);
  }
}
