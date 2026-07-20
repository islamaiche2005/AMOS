import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { ProductNotFoundException } from '../exceptions/product-application.exceptions';

export class PublishProductUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(id: string): Promise<void> {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new ProductNotFoundException(id);
    }

    // product.publish();
    // TODO: Search Indexing Hook
    await this.productRepository.save(product);
  }
}
