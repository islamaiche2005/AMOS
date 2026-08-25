import { Module } from '@nestjs/common';
import { InventoryOperationsController } from './inventory-operations.controller';
import { InventoryOperationsService } from './inventory-operations.service';
import { PrismaInventoryRepository } from './infrastructure/prisma-inventory.repository';
import { DefaultInventoryApplicationService } from './application/implementations/default-inventory-application.service';
import { CreateInventoryUseCase } from './application/use-cases/create-inventory.use-case';
import { AdjustStockUseCase } from './application/use-cases/adjust-stock.use-case';
import { ReserveStockUseCase } from './application/use-cases/reserve-stock.use-case';
import { ReleaseReservationUseCase } from './application/use-cases/release-reservation.use-case';
import { CommitReservationUseCase } from './application/use-cases/commit-reservation.use-case';
import { GetInventoryUseCase } from './application/use-cases/get-inventory.use-case';
import { GetInventoryByVariantUseCase } from './application/use-cases/get-inventory-by-variant.use-case';
import { GetStockAvailabilityUseCase } from './application/use-cases/get-stock-availability.use-case';
import { InventoryRepository } from './domain/interfaces/inventory.repository.interface';

import { FindInventoryQuery } from './application/queries/find-inventory.query';
import { FindInventoryMovementsQuery } from './application/queries/find-inventory-movements.query';

const inventoryRepositoryProvider = {
  provide: 'InventoryRepository',
  useClass: PrismaInventoryRepository,
};

const queryProviders = [
  FindInventoryQuery,
  FindInventoryMovementsQuery,
];

const useCaseProviders = [
  {
    provide: CreateInventoryUseCase,
    useFactory: (repo: InventoryRepository) => new CreateInventoryUseCase(repo),
    inject: ['InventoryRepository'],
  },
  {
    provide: AdjustStockUseCase,
    useFactory: (repo: InventoryRepository) => new AdjustStockUseCase(repo),
    inject: ['InventoryRepository'],
  },
  {
    provide: ReserveStockUseCase,
    useFactory: (repo: InventoryRepository) => new ReserveStockUseCase(repo),
    inject: ['InventoryRepository'],
  },
  {
    provide: ReleaseReservationUseCase,
    useFactory: (repo: InventoryRepository) => new ReleaseReservationUseCase(repo),
    inject: ['InventoryRepository'],
  },
  {
    provide: CommitReservationUseCase,
    useFactory: (repo: InventoryRepository) => new CommitReservationUseCase(repo),
    inject: ['InventoryRepository'],
  },
  {
    provide: GetInventoryUseCase,
    useFactory: (repo: InventoryRepository) => new GetInventoryUseCase(repo),
    inject: ['InventoryRepository'],
  },
  {
    provide: GetInventoryByVariantUseCase,
    useFactory: (repo: InventoryRepository) => new GetInventoryByVariantUseCase(repo),
    inject: ['InventoryRepository'],
  },
  {
    provide: GetStockAvailabilityUseCase,
    useFactory: (repo: InventoryRepository) => new GetStockAvailabilityUseCase(repo),
    inject: ['InventoryRepository'],
  },
];

const applicationServiceProvider = {
  provide: 'InventoryApplicationService',
  useFactory: (
    createInv: CreateInventoryUseCase,
    adjustStock: AdjustStockUseCase,
    reserveStock: ReserveStockUseCase,
    releaseRes: ReleaseReservationUseCase,
    commitRes: CommitReservationUseCase,
    getInv: GetInventoryUseCase,
    getByVariant: GetInventoryByVariantUseCase,
    getAvailability: GetStockAvailabilityUseCase,
  ) => {
    return new DefaultInventoryApplicationService(
      createInv,
      adjustStock,
      reserveStock,
      releaseRes,
      commitRes,
      getInv,
      getByVariant,
      getAvailability,
    );
  },
  inject: [
    CreateInventoryUseCase,
    AdjustStockUseCase,
    ReserveStockUseCase,
    ReleaseReservationUseCase,
    CommitReservationUseCase,
    GetInventoryUseCase,
    GetInventoryByVariantUseCase,
    GetStockAvailabilityUseCase,
  ],
};

@Module({
  imports: [],
  // The legacy tenant-wide controller is intentionally not registered. Its
  // unscoped routes remain in source for internal compatibility review while
  // all HTTP inventory operations use explicit store scope below.
  controllers: [InventoryOperationsController],
  providers: [
    InventoryOperationsService,
    inventoryRepositoryProvider,
    ...useCaseProviders,
    ...queryProviders,
    applicationServiceProvider,
  ],
  exports: [applicationServiceProvider, InventoryOperationsService, ...queryProviders],
})
export class InventoryModule {}
