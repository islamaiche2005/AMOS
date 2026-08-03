import { InventoryStatus } from '../../domain/enums/inventory-status.enum';

export interface InventoryResult {
  id: string;
  tenantId: string;
  variantId: string;
  warehouseId: string;
  onHand: number;
  available: number;
  reserved: number;
  status: InventoryStatus;
  version: number;
}

export interface StockAvailabilityResult {
  variantId: string;
  warehouseId: string;
  available: number;
  status: InventoryStatus;
  isAvailable: boolean;
}
