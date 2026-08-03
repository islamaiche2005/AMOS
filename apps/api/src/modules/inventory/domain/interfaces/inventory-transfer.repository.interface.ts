import { InventoryTransfer } from '../inventory-transfer.aggregate';

export interface InventoryTransferRepository {
  findById(id: string): Promise<InventoryTransfer | null>;
  findByTenant(tenantId: string): Promise<InventoryTransfer[]>;
  save(transfer: InventoryTransfer): Promise<void>;
}
