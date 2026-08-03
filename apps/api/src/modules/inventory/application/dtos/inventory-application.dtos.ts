import { MovementType } from '../../domain/enums/movement-type.enum';
import { InventoryReferenceType } from '../../domain/enums/inventory-reference-type.enum';

export interface CreateInventoryDto {
  tenantId: string;
  variantId: string;
  warehouseId: string;
  initialStock: number;
}

export interface AdjustStockDto {
  movementId?: string;
  sequenceNumber?: bigint;
  type: MovementType;
  quantityChange: number;
  referenceType: InventoryReferenceType;
  referenceId?: string;
  reason?: string;
  actorId?: string;
}

export interface ReserveStockDto {
  movementId?: string;
  sequenceNumber?: bigint;
  referenceType: InventoryReferenceType;
  referenceId: string;
  quantity: number;
  expiresAt?: Date;
  actorId?: string;
}

export interface CommitReservationDto {
  movementId?: string;
  sequenceNumber?: bigint;
  actorId?: string;
}

export interface ReleaseReservationDto {
  movementId?: string;
  sequenceNumber?: bigint;
  actorId?: string;
}

export interface TransferInventoryDto {
  transferId: string;
  tenantId: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  variantId: string;
  quantity: number;
  reference?: string;
  expectedArrivalAt?: Date;
  actorId?: string;
}

export interface ReceiveTransferDto {
  transferId: string;
  tenantId: string;
  actorId: string;
}

export interface GetInventoryHistoryDto {
  tenantId: string;
  warehouseId?: string;
  variantId?: string;
}

export interface CheckInventoryThresholdsDto {
  tenantId: string;
  warehouseId?: string;
}
