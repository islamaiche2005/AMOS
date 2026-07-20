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

export interface ProductApplicationService {
  createProduct(dto: CreateProductDto): Promise<ProductResult>;
  updateProduct(dto: UpdateProductDto): Promise<void>;
  archiveProduct(id: string): Promise<void>;
  restoreProduct(id: string): Promise<void>;
  publishProduct(id: string): Promise<void>;
  unpublishProduct(id: string): Promise<void>;

  addVariant(dto: AddVariantDto): Promise<void>;
  updateVariant(dto: UpdateVariantDto): Promise<void>;
  removeVariant(dto: RemoveVariantDto): Promise<void>;

  addMedia(dto: AddMediaDto): Promise<void>;
  removeMedia(dto: RemoveMediaDto): Promise<void>;
  reorderMedia(dto: ReorderMediaDto): Promise<void>;
}
