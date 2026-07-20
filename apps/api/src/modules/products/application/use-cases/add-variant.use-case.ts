import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { AddVariantDto } from '../dtos/product-application.dtos';
import { ProductNotFoundException } from '../exceptions/product-application.exceptions';
import { ProductFactory } from '../../domain/factories/product.factory';

export class AddVariantUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(dto: AddVariantDto): Promise<void> {
    const product = await this.productRepository.findById(dto.productId);
    if (!product) {
      throw new ProductNotFoundException(dto.productId);
    }

    const variantId = crypto.randomUUID();
    const variant = ProductFactory.createVariant(
      variantId,
      dto.sku,
      dto.attributes,
      dto.stockReference,
      dto.priceOverride,
    );

    product.addVariant(variant);

    // TODO: Inventory Hook (if stockReference provided, validate it exists in WMS)

    await this.productRepository.save(product);
  }
}
