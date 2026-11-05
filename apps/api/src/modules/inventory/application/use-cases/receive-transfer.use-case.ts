import { Injectable, Inject } from '@nestjs/common';
import { ReceiveTransferDto } from '../dtos/inventory-application.dtos';
import { InventoryTransferRepository } from '../../domain/interfaces/inventory-transfer.repository.interface';
import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { MovementId } from '../../domain/value-objects/movement-id.vo';
import { MovementType } from '../../domain/enums/movement-type.enum';
import { InventoryReferenceType } from '../../domain/enums/inventory-reference-type.enum';
import { randomUUID } from 'crypto';

@Injectable()
export class ReceiveTransferUseCase {
  constructor(
    @Inject('InventoryTransferRepository')
    private readonly transferRepo: InventoryTransferRepository,
    @Inject('InventoryRepository')
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute(dto: ReceiveTransferDto): Promise<void> {
    const transfer = await this.transferRepo.findById(dto.transferId);
    if (!transfer) {
      throw new Error('Transfer not found');
    }

    if (transfer.getTenantId() !== dto.tenantId) {
      throw new Error('Transfer not found'); // cross-tenant access returns NotFound
    }

    transfer.receive(dto.actorId);
    transfer.complete(dto.actorId); // typically a distinct step, but combining for simplicity unless specified

    // Add inventory to destination warehouse
    let destInventory = await this.inventoryRepo.findByWarehouseAndVariant(
      dto.tenantId,
      transfer.getDestinationWarehouseId().getValue(),
      transfer.getVariantId()
    );

    if (!destInventory) {
      throw new Error('Destination inventory aggregate not found. Must be initialized first.');
    }

    // Determine a sequence number, here simplified.
    // In reality, this would use a sequence generator.
    const seq = BigInt(Date.now()); 
    
    destInventory.recordMovement(
      MovementId.create(randomUUID()),
      seq,
      MovementType.TRANSFER_IN,
      transfer.getQuantity().getValue(),
      InventoryReferenceType.TRANSFER,
      transfer.getId().getValue(),
      'Transfer Received',
      dto.actorId
    );

    await this.transferRepo.save(transfer);
    await this.inventoryRepo.save(destInventory);
  }
}
