import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateProductVariantDto } from './dto/create-product-variant.dto';
import { UpdateProductVariantDto } from './dto/update-product-variant.dto';
import { CreateProductImageDto } from './dto/create-product-image.dto';
import { UpdateProductImageDto } from './dto/update-product-image.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permission } from '@amos/shared';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('stores/:storeId/products')
@UseGuards(TenantGuard, StoreAccessGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @RequirePermissions(Permission.PRODUCTS_CREATE)
  create(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Body() dto: CreateProductDto,
  ) {
    return this.productsService.create(user.tenantId, storeId, dto);
  }

  @Get()
  @RequirePermissions(Permission.PRODUCTS_VIEW)
  findAll(@CurrentUser() user: any, @Param('storeId') storeId: string) {
    return this.productsService.findAll(user.tenantId, storeId);
  }

  @Get(':id')
  @RequirePermissions(Permission.PRODUCTS_VIEW)
  findOne(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
  ) {
    return this.productsService.findOne(user.tenantId, storeId, id);
  }

  @Patch(':id')
  @RequirePermissions(Permission.PRODUCTS_EDIT)
  update(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(user.tenantId, storeId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.PRODUCTS_DELETE)
  remove(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
  ) {
    return this.productsService.remove(user.tenantId, storeId, id);
  }

  // --- VARIANTS ---

  @Post(':id/variants')
  @RequirePermissions(Permission.PRODUCTS_EDIT)
  createVariant(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') productId: string,
    @Body() dto: CreateProductVariantDto,
  ) {
    return this.productsService.createVariant(user.tenantId, storeId, productId, dto);
  }

  @Patch(':id/variants/:variantId')
  @RequirePermissions(Permission.PRODUCTS_EDIT)
  updateVariant(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') productId: string,
    @Param('variantId') variantId: string,
    @Body() dto: UpdateProductVariantDto,
  ) {
    return this.productsService.updateVariant(user.tenantId, storeId, productId, variantId, dto);
  }

  @Delete(':id/variants/:variantId')
  @RequirePermissions(Permission.PRODUCTS_EDIT)
  removeVariant(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') productId: string,
    @Param('variantId') variantId: string,
  ) {
    return this.productsService.removeVariant(user.tenantId, storeId, productId, variantId);
  }

  // --- IMAGES ---

  @Post(':id/images')
  @RequirePermissions(Permission.PRODUCTS_EDIT)
  createImage(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') productId: string,
    @Body() dto: CreateProductImageDto,
  ) {
    return this.productsService.createImage(user.tenantId, storeId, productId, dto);
  }

  @Patch(':id/images/:imageId')
  @RequirePermissions(Permission.PRODUCTS_EDIT)
  updateImage(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') productId: string,
    @Param('imageId') imageId: string,
    @Body() dto: UpdateProductImageDto,
  ) {
    return this.productsService.updateImage(user.tenantId, storeId, productId, imageId, dto);
  }

  @Delete(':id/images/:imageId')
  @RequirePermissions(Permission.PRODUCTS_EDIT)
  removeImage(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('id') productId: string,
    @Param('imageId') imageId: string,
  ) {
    return this.productsService.removeImage(user.tenantId, storeId, productId, imageId);
  }
}
