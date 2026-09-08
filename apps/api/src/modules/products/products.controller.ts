import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductDto } from './dto/query-product.dto';
import { AttachProductMediaDto } from './dto/attach-product-media.dto';
import { SetFeaturedMediaDto } from './dto/set-featured-media.dto';
import { ReorderProductMediaDto } from './dto/reorder-product-media.dto';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';

import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '@amos/shared';

@ApiTags('Products')
@ApiBearerAuth()
@Controller('stores/:storeId/products')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @RequirePermissions(Permissions.PRODUCTS_CREATE)
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() createProductDto: CreateProductDto,
  ) {
    return this.productsService.create(tenantId, storeId, userId, createProductDto);
  }

  @Get()
  @RequirePermissions(Permissions.PRODUCTS_READ)
  findAll(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: QueryProductDto,
  ) {
    return this.productsService.findAll(tenantId, storeId, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.PRODUCTS_READ)
  findOne(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.productsService.findOne(tenantId, storeId, id);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.PRODUCTS_UPDATE)
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    return this.productsService.update(tenantId, storeId, userId, id, updateProductDto);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.PRODUCTS_DELETE)
  remove(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.productsService.remove(tenantId, storeId, userId, id);
  }

  @Post(':id/media')
  @ApiOperation({ summary: 'Attach media to a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiBody({ type: AttachProductMediaDto })
  @ApiResponse({ status: 201, description: 'Media attached successfully' })
  @ApiResponse({ status: 400, description: 'Media not found or invalid' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @RequirePermissions(Permissions.PRODUCTS_UPDATE)
  attachMedia(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AttachProductMediaDto,
  ) {
    return this.productsService.attachMedia(tenantId, storeId, userId, id, dto);
  }

  @Patch(':id/media/featured')
  @ApiOperation({ summary: 'Set featured media for a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiBody({ type: SetFeaturedMediaDto })
  @ApiResponse({ status: 200, description: 'Featured media set successfully' })
  @ApiResponse({ status: 400, description: 'Media must be attached to the product first' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @RequirePermissions(Permissions.PRODUCTS_UPDATE)
  setFeaturedMedia(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetFeaturedMediaDto,
  ) {
    return this.productsService.setFeaturedMedia(tenantId, storeId, userId, id, dto);
  }

  @Patch(':id/media/order')
  @ApiOperation({ summary: 'Reorder product media gallery' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiBody({ type: ReorderProductMediaDto })
  @ApiResponse({ status: 200, description: 'Media reordered successfully' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @RequirePermissions(Permissions.PRODUCTS_UPDATE)
  reorderMedia(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReorderProductMediaDto,
  ) {
    return this.productsService.reorderMedia(tenantId, storeId, userId, id, dto);
  }

  @Delete(':id/media/:mediaId')
  @ApiOperation({ summary: 'Detach media from a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'mediaId', description: 'Media ID' })
  @ApiResponse({ status: 200, description: 'Media detached successfully' })
  @ApiResponse({ status: 404, description: 'Product or media attachment not found' })
  @RequirePermissions(Permissions.PRODUCTS_UPDATE)
  detachMedia(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('mediaId', new ParseUUIDPipe()) mediaId: string,
  ) {
    return this.productsService.detachMedia(tenantId, storeId, userId, id, mediaId);
  }
}
