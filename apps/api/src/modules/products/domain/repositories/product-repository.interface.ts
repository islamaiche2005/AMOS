import { Product } from '../entities/product.entity';

export interface ProductRepository {
  findById(id: string): Promise<Product | null>;
  save(product: Product): Promise<void>;
  delete(id: string): Promise<void>;
  find(filters?: any): Promise<Product[]>; // Generic filter placeholder for future read models
}
