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
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import {
  CustomerOperationsQueryDto,
  CustomerOrderHistoryQueryDto,
} from './dto/customer-operations.dto';
import { CustomerOperationsService } from './customer-operations.service';

@ApiTags('Customer Operations')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller('stores/:storeId/customers')
export class CustomerOperationsController {
  constructor(private readonly customerOperations: CustomerOperationsService) {}

  @Get()
  @RequirePermissions(Permissions.CUSTOMERS_READ)
  @ApiOperation({ summary: 'List bounded customers with evidence in the explicit store' })
  list(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: CustomerOperationsQueryDto,
  ) {
    return this.customerOperations.list(tenantId, storeId, query);
  }

  @Get(':customerId/orders')
  @RequirePermissions(Permissions.CUSTOMERS_READ)
  @ApiOperation({ summary: 'List immutable commercial order history for a store customer' })
  orderHistory(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('customerId', new ParseUUIDPipe()) customerId: string,
    @Query() query: CustomerOrderHistoryQueryDto,
  ) {
    return this.customerOperations.orderHistory(tenantId, storeId, customerId, query);
  }

  @Get(':customerId')
  @RequirePermissions(Permissions.CUSTOMERS_READ)
  @ApiOperation({ summary: 'Get a store-scoped operational customer profile' })
  detail(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('customerId', new ParseUUIDPipe()) customerId: string,
  ) {
    return this.customerOperations.detail(tenantId, storeId, customerId);
  }
}
