import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { RemoveVariantDto } from '../dtos/product-application.dtos';
import { ProductNotFoundException } from '../exceptions/product-application.exceptions';

export class RemoveVariantUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(dto: RemoveVariantDto): Promise<void> {
    const product = await this.productRepository.findById(dto.productId);
    if (!product) {
      throw new ProductNotFoundException(dto.productId);
    }

    // product.removeVariant(dto.sku);

    // TODO: Orders Hook (prevent removal if tied to active unfulfilled orders)

    await this.productRepository.save(product);
  }
}
