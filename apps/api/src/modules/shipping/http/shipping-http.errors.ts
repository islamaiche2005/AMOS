export class ShippingHttpError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly responseData?: any,
  ) {
    super(message);
    this.name = 'ShippingHttpError';
  }
}

export class ShippingHttpTimeoutError extends ShippingHttpError {
  constructor(message: string = 'Request timeout') {
    super(message, 408);
    this.name = 'ShippingHttpTimeoutError';
  }
}

export class ShippingHttpNetworkError extends ShippingHttpError {
  constructor(message: string) {
    super(message, 503);
    this.name = 'ShippingHttpNetworkError';
  }
}

export class ShippingHttpUnauthorizedError extends ShippingHttpError {
  constructor(message: string = 'Unauthorized', responseData?: any) {
    super(message, 401, responseData);
    this.name = 'ShippingHttpUnauthorizedError';
  }
}

export class ShippingHttpServerError extends ShippingHttpError {
  constructor(
    message: string = 'Server error',
    status: number = 500,
    responseData?: any,
  ) {
    super(message, status, responseData);
    this.name = 'ShippingHttpServerError';
  }
}
