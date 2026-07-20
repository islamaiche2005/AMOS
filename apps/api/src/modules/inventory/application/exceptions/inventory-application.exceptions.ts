export class InventoryApplicationException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InventoryApplicationException';
  }
}

export class InventoryNotFoundException extends InventoryApplicationException {
  constructor(id: string) {
    super(`Inventory with ID ${id} not found.`);
    this.name = 'InventoryNotFoundException';
  }
}

export class DuplicateInventoryException extends InventoryApplicationException {
  constructor(variantId: string, warehouseId: string) {
    super(`Inventory tracking already exists for variant ${variantId} at warehouse ${warehouseId}.`);
    this.name = 'DuplicateInventoryException';
  }
}
