import { Injectable, Inject } from '@nestjs/common';
import { TransferInventoryDto } from '../dtos/inventory-application.dtos';
import { InventoryTransferRepository } from '../../domain/interfaces/inventory-transfer.repository.interface';
import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { InventoryTransfer } from '../../domain/inventory-transfer.aggregate';
import { TransferId } from '../../domain/value-objects/transfer-id.vo';
import { WarehouseId } from '../../domain/value-objects/warehouse-id.vo';
import { StockQuantity } from '../../domain/value-objects/stock-quantity.vo';

@Injectable()
export class TransferInventoryUseCase {
  constructor(
    @Inject('InventoryTransferRepository')
    private readonly transferRepo: InventoryTransferRepository,
    @Inject('InventoryRepository')
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute(dto: TransferInventoryDto): Promise<void> {
    const sourceInventory = await this.inventoryRepo.findByWarehouseAndVariant(dto.tenantId, dto.sourceWarehouseId, dto.variantId);
    if (!sourceInventory) {
      throw new Error('Source inventory not found');
    }

    // Since this is just creating the transfer, we check if there is enough available stock.
    // However, the actual deduction doesn't happen until we start picking/shipping. 
    // In many business domains, creating a transfer automatically reserves stock. 
    // For now, let's just create the transfer.

    const transfer = InventoryTransfer.create(
      TransferId.create(dto.transferId),
      dto.tenantId,
      WarehouseId.create(dto.sourceWarehouseId),
      WarehouseId.create(dto.destinationWarehouseId),
      dto.variantId,
      StockQuantity.create(dto.quantity),
      dto.reference,
      dto.expectedArrivalAt,
      dto.actorId,
    );

    // Initial state is DRAFT. Submit it immediately as per simple workflow?
    transfer.submit();

    await this.transferRepo.save(transfer);
  }
}
