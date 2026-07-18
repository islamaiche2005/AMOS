import { StockMovementType } from '@amos/shared';

export class StockReceivedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly warehouseId: string,
    public readonly productVariantId: string,
    public readonly quantity: number,
    public readonly availableQuantity: number,
    public readonly movementId: string,
  ) {}
}

export class StockReservedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly warehouseId: string,
    public readonly productVariantId: string,
    public readonly quantity: number,
  ) {}
}

export class StockReleasedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly warehouseId: string,
    public readonly productVariantId: string,
    public readonly quantity: number,
  ) {}
}

export class StockAdjustedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly warehouseId: string,
    public readonly productVariantId: string,
    public readonly type: StockMovementType,
    public readonly quantity: number,
    public readonly reason: string,
    public readonly availableQuantity: number,
    public readonly movementId: string,
  ) {}
}

export class StockDeductedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly warehouseId: string,
    public readonly productVariantId: string,
    public readonly quantity: number,
    public readonly availableQuantity: number,
    public readonly movementId: string,
  ) {}
}

export class LowStockDetectedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly warehouseId: string,
    public readonly productVariantId: string,
    public readonly availableQuantity: number,
    public readonly threshold: number,
  ) {}
}

export class StockReturnedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly warehouseId: string,
    public readonly productVariantId: string,
    public readonly quantity: number,
  ) {}
}
