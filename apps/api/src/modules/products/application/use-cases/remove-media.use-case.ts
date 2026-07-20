import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { RemoveMediaDto } from '../dtos/product-application.dtos';
import { ProductNotFoundException } from '../exceptions/product-application.exceptions';

export class RemoveMediaUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(dto: RemoveMediaDto): Promise<void> {
    const product = await this.productRepository.findById(dto.productId);
    if (!product) {
      throw new ProductNotFoundException(dto.productId);
    }

    // product.removeMedia(dto.mediaId);

    // TODO: Media Processing Hook (trigger deletion from CDN/Bucket)

    await this.productRepository.save(product);
  }
}
