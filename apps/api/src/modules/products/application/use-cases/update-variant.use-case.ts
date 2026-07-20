import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { UpdateVariantDto } from '../dtos/product-application.dtos';
import { ProductNotFoundException, VariantNotFoundException } from '../exceptions/product-application.exceptions';

export class UpdateVariantUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(dto: UpdateVariantDto): Promise<void> {
    const product = await this.productRepository.findById(dto.productId);
    if (!product) {
      throw new ProductNotFoundException(dto.productId);
    }

    const variant = product.variants.find(v => v.sku === dto.sku);
    if (!variant) {
      throw new VariantNotFoundException(dto.sku);
    }

    // product.updateVariant(dto.sku, dto.attributes, dto.priceOverride, dto.stockReference);

    await this.productRepository.save(product);
  }
}
