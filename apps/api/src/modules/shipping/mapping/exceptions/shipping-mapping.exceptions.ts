export class ShippingMappingException extends Error {
  constructor(
    message: string,
    public readonly engineCode: string,
    public readonly modelType: string,
  ) {
    super(message);
    this.name = 'ShippingMappingException';
  }
}

export class ProviderMappingNotSupportedException extends ShippingMappingException {
  constructor(engineCode: string, modelType: string) {
    super(
      `Engine [${engineCode}] does not support mapping for domain model: ${modelType}`,
      engineCode,
      modelType,
    );
    this.name = 'ProviderMappingNotSupportedException';
  }
}
