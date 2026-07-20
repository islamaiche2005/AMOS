import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { AdjustStockDto } from '../dtos/inventory-application.dtos';
import { InventoryResult } from '../results/inventory-application.results';
import { InventoryNotFoundException } from '../exceptions/inventory-application.exceptions';
import { InventoryMapper } from '../mappers/inventory.mapper';

export class AdjustStockUseCase {
  constructor(private readonly repository: InventoryRepository) {}

  async execute(id: string, dto: AdjustStockDto): Promise<InventoryResult> {
    const inventory = await this.repository.findById(id);
    if (!inventory) {
      throw new InventoryNotFoundException(id);
    }

    inventory.adjustStock(dto.reason, dto.quantityChange, dto.note);

    // TODO: Emit Event - e.g. StockAdjustedEvent (useful for AI Restocking or Alerting)

    await this.repository.save(inventory);

    return InventoryMapper.toResult(inventory);
  }
}
