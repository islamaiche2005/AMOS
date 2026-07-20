import { InventoryStatus } from '../../domain/enums/inventory-status.enum';

export interface InventoryResult {
  id: string;
  variantId: string;
  warehouseId: string;
  physicalStock: number;
  availableStock: number;
  reservedStock: number;
  status: InventoryStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface StockAvailabilityResult {
  variantId: string;
  warehouseId: string;
  availableStock: number;
  status: InventoryStatus;
  isAvailable: boolean;
}
