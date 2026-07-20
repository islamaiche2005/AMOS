export class ProductDomainException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProductDomainException';
  }
}

export class InvalidProductPricingException extends ProductDomainException {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidProductPricingException';
  }
}

export class InvalidProductSlugException extends ProductDomainException {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidProductSlugException';
  }
}

export class InvalidProductDimensionsException extends ProductDomainException {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidProductDimensionsException';
  }
}

export class InvalidProductWeightException extends ProductDomainException {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidProductWeightException';
  }
}

export class DuplicateVariantSkuException extends ProductDomainException {
  constructor(sku: string) {
    super(`Variant with SKU ${sku} already exists.`);
    this.name = 'DuplicateVariantSkuException';
  }
}
