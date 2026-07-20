import { Injectable } from '@nestjs/common';
import { ProductRepository } from '../domain/repositories/product-repository.interface';
import { Product } from '../domain/entities/product.entity';

@Injectable()
export class InMemoryProductRepository implements ProductRepository {
  private readonly products: Map<string, Product> = new Map();

  async findById(id: string): Promise<Product | null> {
    const product = this.products.get(id);
    return product || null;
  }

  async save(product: Product): Promise<void> {
    this.products.set(product.id, product);
  }

  async delete(id: string): Promise<void> {
    this.products.delete(id);
  }

  async find(_filters?: any): Promise<Product[]> {
    // Basic in-memory find, ignoring complex filters for now
    return Array.from(this.products.values());
  }
}
