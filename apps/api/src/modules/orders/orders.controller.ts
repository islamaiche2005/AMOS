import { Controller, Get, Post, Body, Patch, Param, Query, UseGuards, Version } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { TransitionOrderDto } from './dto/transition-order.dto';
import { ListOrdersDto } from './dto/list-orders.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permission } from '@amos/shared';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('stores/:storeId/orders')
@UseGuards(TenantGuard, StoreAccessGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Version('1')
  @Post()
  @RequirePermissions(Permission.ORDERS_CREATE)
  async create(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Body() createOrderDto: CreateOrderDto,
  ) {
    return this.ordersService.create(user.tenantId, storeId, createOrderDto, user.membershipId);
  }

  @Version('1')
  @Get()
  @RequirePermissions(Permission.ORDERS_VIEW)
  async findAll(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Query() query: ListOrdersDto,
  ) {
    return this.ordersService.findAll(user.tenantId, storeId, query);
  }

  @Version('1')
  @Get(':id')
  @RequirePermissions(Permission.ORDERS_VIEW)
  async findOne(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
  ) {
    return this.ordersService.findOne(user.tenantId, storeId, id);
  }

  @Version('1')
  @Patch(':id')
  @RequirePermissions(Permission.ORDERS_EDIT)
  async update(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() updateOrderDto: UpdateOrderDto,
  ) {
    return this.ordersService.update(user.tenantId, storeId, id, updateOrderDto);
  }

  @Version('1')
  @Post(':id/transition')
  @RequirePermissions(Permission.ORDERS_CONFIRM)
  async transition(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() transitionOrderDto: TransitionOrderDto,
  ) {
    return this.ordersService.transition(user.tenantId, storeId, id, transitionOrderDto, user.membershipId);
  }
}
