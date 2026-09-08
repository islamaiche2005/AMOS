import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { VariantsService } from './variants.service';
import { CreateProductVariantDto } from './dto/create-product-variant.dto';
import { UpdateProductVariantDto } from './dto/update-product-variant.dto';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';

import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '@amos/shared';

@ApiTags('Product Variants')
@ApiBearerAuth()
@Controller('stores/:storeId/products/:productId/variants')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
export class VariantsController {
  constructor(private readonly variantsService: VariantsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a product variant' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiBody({ type: CreateProductVariantDto })
  @ApiResponse({ status: 201, description: 'The variant has been successfully created.' })
  @ApiResponse({ status: 400, description: 'Invalid inventory values or bad request.' })
  @ApiResponse({ status: 409, description: 'SKU or Barcode conflict.' })
  @RequirePermissions(Permissions.PRODUCTS_CREATE)
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Body() createProductVariantDto: CreateProductVariantDto,
  ) {
    return this.variantsService.create(tenantId, storeId, userId, productId, createProductVariantDto);
  }

  @Get()
  @ApiOperation({ summary: 'List product variants' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'List of variants.' })
  @RequirePermissions(Permissions.PRODUCTS_READ)
  findAll(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('productId', new ParseUUIDPipe()) productId: string,
  ) {
    return this.variantsService.findAll(tenantId, storeId, productId);
  }

  @Patch(':variantId')
  @ApiOperation({ summary: 'Update a product variant' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'variantId', description: 'Variant ID' })
  @ApiBody({ type: UpdateProductVariantDto })
  @ApiResponse({ status: 200, description: 'The variant has been successfully updated.' })
  @RequirePermissions(Permissions.PRODUCTS_UPDATE)
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Param('variantId', new ParseUUIDPipe()) variantId: string,
    @Body() updateProductVariantDto: UpdateProductVariantDto,
  ) {
    return this.variantsService.update(tenantId, storeId, userId, productId, variantId, updateProductVariantDto);
  }

  @Delete(':variantId')
  @ApiOperation({ summary: 'Delete a product variant' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'variantId', description: 'Variant ID' })
  @ApiResponse({ status: 200, description: 'The variant has been successfully deleted.' })
  @RequirePermissions(Permissions.PRODUCTS_DELETE)
  remove(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Param('variantId', new ParseUUIDPipe()) variantId: string,
  ) {
    return this.variantsService.remove(tenantId, storeId, userId, productId, variantId);
  }
}
