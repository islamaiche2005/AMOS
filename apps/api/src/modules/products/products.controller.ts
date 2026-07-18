import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards } from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';

@Controller('stores/:storeId/products')
@UseGuards(AuthGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  create(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Body() dto: CreateProductDto
  ) {
    return this.productsService.create(tenantId, storeId, dto);
  }

  @Get()
  findAll(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Query() query: Record<string, unknown>
  ) {
    return this.productsService.findAll(tenantId, storeId, query);
  }

  @Get(':id')
  findOne(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('id') id: string
  ) {
    return this.productsService.findOne(tenantId, storeId, id);
  }

  @Patch(':id')
  update(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() dto: Record<string, unknown>
  ) {
    return this.productsService.update(tenantId, storeId, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('id') id: string
  ) {
    return this.productsService.remove(tenantId, storeId, id);
  }
}
