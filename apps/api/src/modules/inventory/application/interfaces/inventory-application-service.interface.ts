import { AdjustStockDto, CreateInventoryDto, ReserveStockDto, ReleaseReservationDto, CommitReservationDto } from '../dtos/inventory-application.dtos';
import { InventoryResult, StockAvailabilityResult } from '../results/inventory-application.results';

export interface InventoryApplicationService {
  createInventory(id: string, dto: CreateInventoryDto): Promise<InventoryResult>;
  adjustStock(id: string, dto: AdjustStockDto): Promise<InventoryResult>;
  reserveStock(id: string, reservationId: string, dto: ReserveStockDto): Promise<InventoryResult>;
  releaseReservation(id: string, reservationId: string, dto: ReleaseReservationDto): Promise<InventoryResult>;
  commitReservation(id: string, reservationId: string, dto: CommitReservationDto): Promise<InventoryResult>;
  getInventory(id: string): Promise<InventoryResult>;
  getInventoryByVariant(variantId: string): Promise<InventoryResult[]>;
  getStockAvailability(tenantId: string, variantId: string, warehouseId: string, requestedQuantity: number): Promise<StockAvailabilityResult>;
}
