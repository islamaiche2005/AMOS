import { ProductRepository } from '../../domain/repositories/product-repository.interface';
import { AddMediaDto } from '../dtos/product-application.dtos';
import { ProductNotFoundException } from '../exceptions/product-application.exceptions';
import { ProductFactory } from '../../domain/factories/product.factory';

export class AddMediaUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(dto: AddMediaDto): Promise<void> {
    const product = await this.productRepository.findById(dto.productId);
    if (!product) {
      throw new ProductNotFoundException(dto.productId);
    }

    const mediaId = crypto.randomUUID();
    const media = ProductFactory.createMedia(
      mediaId,
      dto.storageProvider,
      dto.storageKey,
      dto.url,
      dto.type,
      dto.altText,
      // product.media.length, // auto-append displayOrder
      undefined,
      dto.isPrimary,
    );

    product.addMedia(media);

    // TODO: Media Processing Hook (e.g. trigger thumbnail generation)

    await this.productRepository.save(product);
  }
}
