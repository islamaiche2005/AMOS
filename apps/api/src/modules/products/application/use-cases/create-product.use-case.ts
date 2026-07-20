import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { CreateProductDto } from '../dtos/product-application.dtos';
import { ProductResult } from '../results/product-application.results';
import { ProductFactory } from '../../domain/factories/product.factory';

export class CreateProductUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(dto: CreateProductDto): Promise<ProductResult> {
    const productId = crypto.randomUUID(); // In real app, might use a dedicated ID generator
    const product = ProductFactory.createProduct(
      productId,
      dto.name,
      dto.slug,
      dto.description,
      {
        basePrice: dto.basePrice,
        currency: dto.currency,
        compareAtPrice: dto.compareAtPrice,
        costPrice: dto.costPrice,
        isTaxable: dto.isTaxable,
      },
      dto.type,
    );

    // TODO: AI Product Generation Hook
    // If name/description empty, could invoke AI generation service here

    await this.productRepository.save(product);

    // TODO: Search Indexing Hook (e.g. event bus publish ProductCreatedEvent)

    return {
      id: product.id,
      name: product.name,
      slug: product.slug.value,
      status: product.status,
      type: product.type,
      visibility: product.visibility,
      pricing: {
        basePrice: product.pricing.basePrice,
        currency: product.pricing.currency,
        compareAtPrice: product.pricing.compareAtPrice,
        costPrice: product.pricing.costPrice,
        isTaxable: product.pricing.isTaxable,
      },
      variants: [],
      media: [],
    };
  }
}
