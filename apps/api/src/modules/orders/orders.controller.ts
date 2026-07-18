import { Controller, Get, Post, Body, Param, Query, UseGuards, Version } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { TransitionOrderDto, CancelOrderDto, ReturnOrderDto, AddOrderNoteDto } from './dto/transition-order.dto';
import { ListOrdersDto } from './dto/list-orders.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permission } from '@amos/shared';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { OrderStatus } from '@prisma/client';

@Controller('stores/:storeId/orders')
@UseGuards(TenantGuard, StoreAccessGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Version('1')
  @Post()
  @RequirePermissions(Permission.ORDERS_CREATE)
  async create(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Body() createOrderDto: CreateOrderDto,
  ) {
    return this.ordersService.create(user.tenantId as string, storeId as string, createOrderDto, user.membershipId as string);
  }

  @Version('1')
  @Get()
  @RequirePermissions(Permission.ORDERS_VIEW)
  async findAll(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Query() query: ListOrdersDto,
  ) {
    return this.ordersService.findAll(user.tenantId as string, storeId as string, query);
  }

  @Version('1')
  @Get(':id')
  @RequirePermissions(Permission.ORDERS_VIEW)
  async findOne(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
  ) {
    return this.ordersService.findOne(user.tenantId as string, storeId as string, id);
  }

  @Version('1')
  @Post(':id/transition')
  @RequirePermissions(Permission.ORDERS_CONFIRM)
  async transition(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() transitionOrderDto: TransitionOrderDto,
  ) {
    return this.ordersService.transition(user.tenantId as string, storeId as string, id, transitionOrderDto, user.membershipId as string);
  }

  @Version('1')
  @Post(':id/cancel')
  @RequirePermissions(Permission.ORDERS_CONFIRM)
  async cancelOrder(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() cancelOrderDto: CancelOrderDto,
  ) {
    return this.ordersService.transition(user.tenantId as string, storeId as string, id, { toStatus: OrderStatus.CANCELLED, reason: cancelOrderDto.reason }, user.membershipId as string);
  }

  @Version('1')
  @Post(':id/return')
  @RequirePermissions(Permission.ORDERS_CONFIRM)
  async returnOrder(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() returnOrderDto: ReturnOrderDto,
  ) {
    return this.ordersService.transition(user.tenantId as string, storeId as string, id, { toStatus: OrderStatus.RETURNED, reason: returnOrderDto.reason }, user.membershipId as string);
  }

  @Version('1')
  @Post(':id/notes')
  @RequirePermissions(Permission.ORDERS_EDIT)
  async addNote(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() addOrderNoteDto: AddOrderNoteDto,
  ) {
    return this.ordersService.addNote(user.tenantId as string, storeId as string, id, addOrderNoteDto.content, user.membershipId as string);
  }
}
