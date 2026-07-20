import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { ProductNotFoundException } from '../exceptions/product-application.exceptions';
// import { ProductStatus } from '../../domain/enums/product-status.enum';

export class ArchiveProductUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(id: string): Promise<void> {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new ProductNotFoundException(id);
    }

    // product.archive();
    
    // TODO: Search Indexing Hook (Remove from index)
    // TODO: Orders/Inventory Hook (Ensure no active carts conflict)

    await this.productRepository.save(product);
  }
}
