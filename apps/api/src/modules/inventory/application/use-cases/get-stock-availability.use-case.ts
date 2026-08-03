import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { StockAvailabilityResult } from '../results/inventory-application.results';
import { InventoryNotFoundException } from '../exceptions/inventory-application.exceptions';
import { InventoryMapper } from '../mappers/inventory.mapper';

export class GetStockAvailabilityUseCase {
  constructor(private readonly repository: InventoryRepository) {}

  async execute(tenantId: string, variantId: string, warehouseId: string, requestedQuantity: number): Promise<StockAvailabilityResult> {
    const inventory = await this.repository.findByWarehouseAndVariant(tenantId, warehouseId, variantId);
    
    if (!inventory) {
      throw new InventoryNotFoundException(`variantId: ${variantId}, warehouseId: ${warehouseId}`);
    }

    return InventoryMapper.toAvailabilityResult(inventory, requestedQuantity);
  }
}
