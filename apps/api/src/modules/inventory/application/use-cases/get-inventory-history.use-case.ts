import { Injectable, Inject } from '@nestjs/common';
import { GetInventoryHistoryDto } from '../dtos/inventory-application.dtos';
import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { InventoryMovement } from '../../domain/entities/inventory-movement.entity';

@Injectable()
export class GetInventoryHistoryUseCase {
  constructor(
    @Inject('InventoryRepository')
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute(dto: GetInventoryHistoryDto): Promise<InventoryMovement[]> {
    if (dto.warehouseId && dto.variantId) {
      const inventory = await this.inventoryRepo.findByWarehouseAndVariant(dto.tenantId, dto.warehouseId, dto.variantId);
      if (!inventory) {
        throw new Error('Inventory not found');
      }
      return inventory.getMovements();
    }
    
    // In a real application, there would be a dedicated MovementRepository for querying across
    // multiple inventories or filtering by date/type.
    throw new Error('Not implemented for querying without specific warehouse and variant.');
  }
}
