export class CourierResolutionException extends Error {
  constructor(courierId: string) {
    super(`Could not resolve courier configuration for ID: ${courierId}`);
    this.name = 'CourierResolutionException';
  }
}

export class EngineExecutionException extends Error {
  constructor(
    message: string,
    public readonly engineCode: string,
    public readonly operation: string,
  ) {
    super(message);
    this.name = 'EngineExecutionException';
  }
}

export class EngineCapabilityException extends EngineExecutionException {
  constructor(engineCode: string, capability: string) {
    super(
      `Engine [${engineCode}] does not support required capability: ${capability}`,
      engineCode,
      capability,
    );
    this.name = 'EngineCapabilityException';
  }
}
