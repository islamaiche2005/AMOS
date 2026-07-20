import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { DefaultProductApplicationService } from './application/implementations/default-product-application.service';
import { InMemoryProductRepository } from './infrastructure/in-memory-product.repository';

// Use Cases
import { CreateProductUseCase } from './application/use-cases/create-product.use-case';
import { UpdateProductUseCase } from './application/use-cases/update-product.use-case';
import { ArchiveProductUseCase } from './application/use-cases/archive-product.use-case';
import { RestoreProductUseCase } from './application/use-cases/restore-product.use-case';
import { PublishProductUseCase } from './application/use-cases/publish-product.use-case';
import { UnpublishProductUseCase } from './application/use-cases/unpublish-product.use-case';
import { AddVariantUseCase } from './application/use-cases/add-variant.use-case';
import { UpdateVariantUseCase } from './application/use-cases/update-variant.use-case';
import { RemoveVariantUseCase } from './application/use-cases/remove-variant.use-case';
import { AddMediaUseCase } from './application/use-cases/add-media.use-case';
import { RemoveMediaUseCase } from './application/use-cases/remove-media.use-case';
import { ReorderMediaUseCase } from './application/use-cases/reorder-media.use-case';

@Module({
  controllers: [ProductsController],
  providers: [
    // Repositories
    {
      provide: 'ProductRepository',
      useClass: InMemoryProductRepository,
    },

    // Use Cases
    {
      provide: CreateProductUseCase,
      useFactory: (repo) => new CreateProductUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: UpdateProductUseCase,
      useFactory: (repo) => new UpdateProductUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: ArchiveProductUseCase,
      useFactory: (repo) => new ArchiveProductUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: RestoreProductUseCase,
      useFactory: (repo) => new RestoreProductUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: PublishProductUseCase,
      useFactory: (repo) => new PublishProductUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: UnpublishProductUseCase,
      useFactory: (repo) => new UnpublishProductUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: AddVariantUseCase,
      useFactory: (repo) => new AddVariantUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: UpdateVariantUseCase,
      useFactory: (repo) => new UpdateVariantUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: RemoveVariantUseCase,
      useFactory: (repo) => new RemoveVariantUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: AddMediaUseCase,
      useFactory: (repo) => new AddMediaUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: RemoveMediaUseCase,
      useFactory: (repo) => new RemoveMediaUseCase(repo),
      inject: ['ProductRepository'],
    },
    {
      provide: ReorderMediaUseCase,
      useFactory: (repo) => new ReorderMediaUseCase(repo),
      inject: ['ProductRepository'],
    },

    // Application Service
    {
      provide: 'ProductApplicationService',
      useFactory: (
        createUsecase,
        updateUsecase,
        archiveUsecase,
        restoreUsecase,
        publishUsecase,
        unpublishUsecase,
        addVariantUsecase,
        updateVariantUsecase,
        removeVariantUsecase,
        addMediaUsecase,
        removeMediaUsecase,
        reorderMediaUsecase,
      ) => {
        return new DefaultProductApplicationService(
          createUsecase,
          updateUsecase,
          archiveUsecase,
          restoreUsecase,
          publishUsecase,
          unpublishUsecase,
          addVariantUsecase,
          updateVariantUsecase,
          removeVariantUsecase,
          addMediaUsecase,
          removeMediaUsecase,
          reorderMediaUsecase,
        );
      },
      inject: [
        CreateProductUseCase,
        UpdateProductUseCase,
        ArchiveProductUseCase,
        RestoreProductUseCase,
        PublishProductUseCase,
        UnpublishProductUseCase,
        AddVariantUseCase,
        UpdateVariantUseCase,
        RemoveVariantUseCase,
        AddMediaUseCase,
        RemoveMediaUseCase,
        ReorderMediaUseCase,
      ],
    },
  ],
  exports: ['ProductApplicationService'],
})
export class ProductsModule {}
