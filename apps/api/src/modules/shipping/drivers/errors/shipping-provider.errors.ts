export class ShippingProviderError extends Error {
  constructor(
    message: string,
    public readonly providerCode?: string,
  ) {
    super(message);
    this.name = 'ShippingProviderError';
  }
}

export class ProviderAuthenticationError extends ShippingProviderError {
  constructor(message: string, providerCode?: string) {
    super(message, providerCode);
    this.name = 'ProviderAuthenticationError';
  }
}

export class ProviderValidationError extends ShippingProviderError {
  constructor(message: string, providerCode?: string) {
    super(message, providerCode);
    this.name = 'ProviderValidationError';
  }
}

export class ProviderRateLimitError extends ShippingProviderError {
  constructor(message: string, providerCode?: string) {
    super(message, providerCode);
    this.name = 'ProviderRateLimitError';
  }
}

export class ProviderUnavailableError extends ShippingProviderError {
  constructor(message: string, providerCode?: string) {
    super(message, providerCode);
    this.name = 'ProviderUnavailableError';
  }
}
