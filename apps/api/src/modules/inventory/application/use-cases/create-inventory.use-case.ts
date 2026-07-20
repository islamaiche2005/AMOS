import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { CreateInventoryDto } from '../dtos/inventory-application.dtos';
import { InventoryResult } from '../results/inventory-application.results';
import { InventoryFactory } from '../../domain/factories/inventory.factory';
import { DuplicateInventoryException } from '../exceptions/inventory-application.exceptions';
import { InventoryMapper } from '../mappers/inventory.mapper';

export class CreateInventoryUseCase {
  constructor(private readonly repository: InventoryRepository) {}

  async execute(id: string, dto: CreateInventoryDto): Promise<InventoryResult> {
    const existing = await this.repository.findByVariantAndWarehouse(dto.variantId, dto.warehouseId);
    if (existing) {
      throw new DuplicateInventoryException(dto.variantId, dto.warehouseId);
    }

    const inventory = InventoryFactory.createNew(
      id,
      dto.variantId,
      dto.warehouseId,
      dto.initialStock,
    );

    // TODO: Emit Event - e.g. InventoryInitializedEvent
    
    await this.repository.save(inventory);
    
    return InventoryMapper.toResult(inventory);
  }
}
