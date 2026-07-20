import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { UpdateProductDto } from '../dtos/product-application.dtos';
import { ProductNotFoundException } from '../exceptions/product-application.exceptions';

export class UpdateProductUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(dto: UpdateProductDto): Promise<void> {
    const product = await this.productRepository.findById(dto.id);
    if (!product) {
      throw new ProductNotFoundException(dto.id);
    }

    // In a real app, we'd have setter methods or an update method on the Product aggregate.
    // For this purely domain representation, we assume the aggregate controls its own state.
    // e.g. product.updateDetails(dto.name, dto.description);
    // product.updatePricing(new ProductPricing(...));
    
    // TODO: Pricing Engine Hook (validate updated pricing constraints contextually)

    await this.productRepository.save(product);
  }
}
