export class ProductApplicationException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProductApplicationException';
  }
}

export class ProductNotFoundException extends ProductApplicationException {
  constructor(id: string) {
    super(`Product with ID ${id} was not found.`);
    this.name = 'ProductNotFoundException';
  }
}

export class VariantNotFoundException extends ProductApplicationException {
  constructor(sku: string) {
    super(`Variant with SKU ${sku} was not found.`);
    this.name = 'VariantNotFoundException';
  }
}

export class MediaNotFoundException extends ProductApplicationException {
  constructor(id: string) {
    super(`Media with ID ${id} was not found.`);
    this.name = 'MediaNotFoundException';
  }
}
