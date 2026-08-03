import { InventoryApplicationService } from '../interfaces/inventory-application-service.interface';
import { AdjustStockDto, CreateInventoryDto, ReserveStockDto, ReleaseReservationDto, CommitReservationDto } from '../dtos/inventory-application.dtos';
import { InventoryResult, StockAvailabilityResult } from '../results/inventory-application.results';
import { CreateInventoryUseCase } from '../use-cases/create-inventory.use-case';
import { AdjustStockUseCase } from '../use-cases/adjust-stock.use-case';
import { ReserveStockUseCase } from '../use-cases/reserve-stock.use-case';
import { ReleaseReservationUseCase } from '../use-cases/release-reservation.use-case';
import { CommitReservationUseCase } from '../use-cases/commit-reservation.use-case';
import { GetInventoryUseCase } from '../use-cases/get-inventory.use-case';
import { GetInventoryByVariantUseCase } from '../use-cases/get-inventory-by-variant.use-case';
import { GetStockAvailabilityUseCase } from '../use-cases/get-stock-availability.use-case';

export class DefaultInventoryApplicationService implements InventoryApplicationService {
  constructor(
    private readonly createInventoryUseCase: CreateInventoryUseCase,
    private readonly adjustStockUseCase: AdjustStockUseCase,
    private readonly reserveStockUseCase: ReserveStockUseCase,
    private readonly releaseReservationUseCase: ReleaseReservationUseCase,
    private readonly commitReservationUseCase: CommitReservationUseCase,
    private readonly getInventoryUseCase: GetInventoryUseCase,
    private readonly getInventoryByVariantUseCase: GetInventoryByVariantUseCase,
    private readonly getStockAvailabilityUseCase: GetStockAvailabilityUseCase,
  ) {}

  createInventory(id: string, dto: CreateInventoryDto): Promise<InventoryResult> {
    return this.createInventoryUseCase.execute(id, dto);
  }

  adjustStock(id: string, dto: AdjustStockDto): Promise<InventoryResult> {
    return this.adjustStockUseCase.execute(id, dto);
  }

  reserveStock(id: string, reservationId: string, dto: ReserveStockDto): Promise<InventoryResult> {
    return this.reserveStockUseCase.execute(id, reservationId, dto);
  }

  releaseReservation(id: string, reservationId: string, dto: ReleaseReservationDto): Promise<InventoryResult> {
    return this.releaseReservationUseCase.execute(id, reservationId, dto);
  }

  commitReservation(id: string, reservationId: string, dto: CommitReservationDto): Promise<InventoryResult> {
    return this.commitReservationUseCase.execute(id, reservationId, dto);
  }

  getInventory(id: string): Promise<InventoryResult> {
    return this.getInventoryUseCase.execute(id);
  }

  getInventoryByVariant(variantId: string): Promise<InventoryResult[]> {
    return this.getInventoryByVariantUseCase.execute(variantId);
  }

  getStockAvailability(tenantId: string, variantId: string, warehouseId: string, requestedQuantity: number): Promise<StockAvailabilityResult> {
    return this.getStockAvailabilityUseCase.execute(tenantId, variantId, warehouseId, requestedQuantity);
  }
}
