import { Controller, Get, Post, Body, Patch, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { QueryOrderDto } from './dto/query-order.dto';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';

import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '@amos/shared';

@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new order' })
  @ApiResponse({ status: 201, description: 'The order has been successfully created.' })
  @ApiResponse({ status: 400, description: 'Invalid input or insufficient inventory.' })
  @RequirePermissions(Permissions.ORDERS_CREATE)
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() createOrderDto: CreateOrderDto
  ) {
    return this.ordersService.create(tenantId, userId, createOrderDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all orders for the current tenant' })
  @ApiResponse({ status: 200, description: 'List of orders.' })
  @RequirePermissions(Permissions.ORDERS_READ)
  findAll(@CurrentTenant() tenantId: string, @Query() query: QueryOrderDto) {
    return this.ordersService.findAll(tenantId, query);
  }

  @Get('stores/:storeId')
  @ApiOperation({ summary: 'Get orders for an explicitly scoped store' })
  @ApiResponse({ status: 200, description: 'Store-scoped list of orders.' })
  @RequirePermissions(Permissions.ORDERS_READ)
  findAllForStore(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: QueryOrderDto,
  ) {
    return this.ordersService.findAll(tenantId, { ...query, storeId });
  }

  @Get('stores/:storeId/:id')
  @ApiOperation({ summary: 'Get safe operational order detail for an explicit store' })
  @ApiResponse({ status: 200, description: 'Store-scoped operational order detail.' })
  @ApiResponse({ status: 404, description: 'Order not found in store scope.' })
  @RequirePermissions(Permissions.ORDERS_READ)
  findOperationalDetail(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.ordersService.findOperationalDetail(tenantId, storeId, id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific order by ID' })
  @ApiResponse({ status: 200, description: 'The order details.' })
  @ApiResponse({ status: 404, description: 'Order not found.' })
  @RequirePermissions(Permissions.ORDERS_READ)
  findOne(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.ordersService.findOne(tenantId, id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update the status of an order' })
  @ApiResponse({ status: 200, description: 'The order status has been updated.' })
  @ApiResponse({ status: 404, description: 'Order not found.' })
  @RequirePermissions(Permissions.ORDERS_UPDATE)
  updateStatus(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('id') id: string,
    @Body() updateOrderStatusDto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(tenantId, userId, id, updateOrderStatusDto);
  }
}
