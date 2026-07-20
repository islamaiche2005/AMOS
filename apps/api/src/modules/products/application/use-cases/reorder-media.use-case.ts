import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { ReorderMediaDto } from '../dtos/product-application.dtos';
import { ProductNotFoundException } from '../exceptions/product-application.exceptions';

export class ReorderMediaUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(dto: ReorderMediaDto): Promise<void> {
    const product = await this.productRepository.findById(dto.productId);
    if (!product) {
      throw new ProductNotFoundException(dto.productId);
    }

    // product.reorderMedia(dto.mediaIds);

    await this.productRepository.save(product);
  }
}
