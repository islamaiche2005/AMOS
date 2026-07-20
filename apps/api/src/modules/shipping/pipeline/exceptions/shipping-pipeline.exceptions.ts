export class ShippingPipelineException extends Error {
  constructor(message: string, public readonly operation: string) {
    super(message);
    this.name = 'ShippingPipelineException';
  }
}

export class MiddlewareExecutionException extends ShippingPipelineException {
  constructor(middlewareName: string, operation: string, cause?: Error) {
    super(`Middleware [${middlewareName}] failed during operation: ${operation}`, operation);
    this.name = 'MiddlewareExecutionException';
    if (cause) {
      this.stack += `\nCaused by: ${cause.stack}`;
    }
  }
}
