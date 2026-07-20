import { AdjustmentReason } from '../../domain/enums/adjustment-reason.enum';

export interface CreateInventoryDto {
  variantId: string;
  warehouseId: string;
  initialStock: number;
}

export interface AdjustStockDto {
  reason: AdjustmentReason;
  quantityChange: number;
  note?: string;
}

export interface ReserveStockDto {
  referenceId: string; // e.g., order ID
  quantity: number;
  expiresAt?: Date;
}
