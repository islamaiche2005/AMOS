import { ProductApplicationService } from '../interfaces/product-application-service.interface';
import {
  AddMediaDto,
  AddVariantDto,
  CreateProductDto,
  RemoveMediaDto,
  RemoveVariantDto,
  ReorderMediaDto,
  UpdateProductDto,
  UpdateVariantDto,
} from '../dtos/product-application.dtos';
import { ProductResult } from '../results/product-application.results';

import { CreateProductUseCase } from '../use-cases/create-product.use-case';
import { UpdateProductUseCase } from '../use-cases/update-product.use-case';
import { ArchiveProductUseCase } from '../use-cases/archive-product.use-case';
import { RestoreProductUseCase } from '../use-cases/restore-product.use-case';
import { PublishProductUseCase } from '../use-cases/publish-product.use-case';
import { UnpublishProductUseCase } from '../use-cases/unpublish-product.use-case';
import { AddVariantUseCase } from '../use-cases/add-variant.use-case';
import { UpdateVariantUseCase } from '../use-cases/update-variant.use-case';
import { RemoveVariantUseCase } from '../use-cases/remove-variant.use-case';
import { AddMediaUseCase } from '../use-cases/add-media.use-case';
import { RemoveMediaUseCase } from '../use-cases/remove-media.use-case';
import { ReorderMediaUseCase } from '../use-cases/reorder-media.use-case';

export class DefaultProductApplicationService implements ProductApplicationService {
  constructor(
    private readonly createProductUseCase: CreateProductUseCase,
    private readonly updateProductUseCase: UpdateProductUseCase,
    private readonly archiveProductUseCase: ArchiveProductUseCase,
    private readonly restoreProductUseCase: RestoreProductUseCase,
    private readonly publishProductUseCase: PublishProductUseCase,
    private readonly unpublishProductUseCase: UnpublishProductUseCase,
    private readonly addVariantUseCase: AddVariantUseCase,
    private readonly updateVariantUseCase: UpdateVariantUseCase,
    private readonly removeVariantUseCase: RemoveVariantUseCase,
    private readonly addMediaUseCase: AddMediaUseCase,
    private readonly removeMediaUseCase: RemoveMediaUseCase,
    private readonly reorderMediaUseCase: ReorderMediaUseCase,
  ) {}

  async createProduct(dto: CreateProductDto): Promise<ProductResult> {
    return this.createProductUseCase.execute(dto);
  }

  async updateProduct(dto: UpdateProductDto): Promise<void> {
    return this.updateProductUseCase.execute(dto);
  }

  async archiveProduct(id: string): Promise<void> {
    return this.archiveProductUseCase.execute(id);
  }

  async restoreProduct(id: string): Promise<void> {
    return this.restoreProductUseCase.execute(id);
  }

  async publishProduct(id: string): Promise<void> {
    return this.publishProductUseCase.execute(id);
  }

  async unpublishProduct(id: string): Promise<void> {
    return this.unpublishProductUseCase.execute(id);
  }

  async addVariant(dto: AddVariantDto): Promise<void> {
    return this.addVariantUseCase.execute(dto);
  }

  async updateVariant(dto: UpdateVariantDto): Promise<void> {
    return this.updateVariantUseCase.execute(dto);
  }

  async removeVariant(dto: RemoveVariantDto): Promise<void> {
    return this.removeVariantUseCase.execute(dto);
  }

  async addMedia(dto: AddMediaDto): Promise<void> {
    return this.addMediaUseCase.execute(dto);
  }

  async removeMedia(dto: RemoveMediaDto): Promise<void> {
    return this.removeMediaUseCase.execute(dto);
  }

  async reorderMedia(dto: ReorderMediaDto): Promise<void> {
    return this.reorderMediaUseCase.execute(dto);
  }
}
