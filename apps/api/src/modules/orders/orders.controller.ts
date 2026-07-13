import { Controller, Get, Post, Patch, Version } from '@nestjs/common';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Version('1') @Get() async findAll() { return { message: 'Orders list — Phase 3' }; }
  @Version('1') @Get(':id') async findOne() { return { message: 'Order detail — Phase 3' }; }
  @Version('1') @Post() async create() { return { message: 'Order create — Phase 3' }; }
  @Version('1') @Patch(':id/status') async updateStatus() { return { message: 'Order status update — Phase 3' }; }
  @Version('1') @Post(':id/confirm') async confirm() { return { message: 'Order confirm — Phase 3' }; }
}
