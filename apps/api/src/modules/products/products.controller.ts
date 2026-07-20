import { Controller, Get, Post, Body, Patch, Param, Inject } from '@nestjs/common';
import { ProductApplicationService } from './application/interfaces/product-application-service.interface';
import { CreateProductDto } from './dto/create-product.dto';
import { AddVariantDto, UpdateVariantDto, RemoveVariantDto } from './dto/variant.dto';
import { AddMediaDto, RemoveMediaDto, ReorderMediaDto } from './dto/media.dto';
import { ProductResult } from './application/results/product-application.results';

@Controller('products')
// TODO: Future AuthGuard integration
// TODO: Future Multi-Tenancy extraction (TenantId from token)
export class ProductsController {
  constructor(
    @Inject('ProductApplicationService')
    private readonly productApplicationService: ProductApplicationService,
  ) {}

  @Post()
  // TODO: Permission check (e.g. CanCreateProduct)
  async createProduct(@Body() dto: CreateProductDto): Promise<ProductResult> {
    return this.productApplicationService.createProduct(dto);
  }

  @Get()
  // TODO: Implement Pagination, Filtering, Sorting DTOs and Logic
  async getProducts(): Promise<{ data: any[]; total: number }> {
    // Basic placeholder for finding products
    // In real implementation, this would call a query service or read model
    return { data: [], total: 0 };
  }

  @Get(':id')
  async getProduct(@Param('id') _id: string): Promise<ProductResult | null> {
    // Basic placeholder. Usually would have a GetProductUseCase or query service
    return null;
  }

  @Patch(':id/publish')
  async publishProduct(@Param('id') id: string): Promise<void> {
    return this.productApplicationService.publishProduct(id);
  }

  @Patch(':id/unpublish')
  async unpublishProduct(@Param('id') id: string): Promise<void> {
    return this.productApplicationService.unpublishProduct(id);
  }

  @Patch(':id/archive')
  async archiveProduct(@Param('id') id: string): Promise<void> {
    return this.productApplicationService.archiveProduct(id);
  }

  @Patch(':id/restore')
  async restoreProduct(@Param('id') id: string): Promise<void> {
    return this.productApplicationService.restoreProduct(id);
  }

  @Patch(':id/add-variant')
  async addVariant(
    @Param('id') id: string,
    @Body() dto: Omit<AddVariantDto, 'productId'>,
  ): Promise<void> {
    return this.productApplicationService.addVariant({ ...dto, productId: id });
  }

  @Patch(':id/update-variant')
  async updateVariant(
    @Param('id') id: string,
    @Body() dto: Omit<UpdateVariantDto, 'productId'>,
  ): Promise<void> {
    return this.productApplicationService.updateVariant({ ...dto, productId: id });
  }

  @Patch(':id/remove-variant')
  async removeVariant(
    @Param('id') id: string,
    @Body() dto: Omit<RemoveVariantDto, 'productId'>,
  ): Promise<void> {
    return this.productApplicationService.removeVariant({ ...dto, productId: id });
  }

  @Patch(':id/add-media')
  async addMedia(
    @Param('id') id: string,
    @Body() dto: Omit<AddMediaDto, 'productId'>,
  ): Promise<void> {
    return this.productApplicationService.addMedia({ ...dto, productId: id });
  }

  @Patch(':id/remove-media')
  async removeMedia(
    @Param('id') id: string,
    @Body() dto: Omit<RemoveMediaDto, 'productId'>,
  ): Promise<void> {
    return this.productApplicationService.removeMedia({ ...dto, productId: id });
  }

  @Patch(':id/reorder-media')
  async reorderMedia(
    @Param('id') id: string,
    @Body() dto: Omit<ReorderMediaDto, 'productId'>,
  ): Promise<void> {
    return this.productApplicationService.reorderMedia({ ...dto, productId: id });
  }
}
