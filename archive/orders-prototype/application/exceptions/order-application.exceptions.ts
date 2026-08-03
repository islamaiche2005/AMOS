export class OrderApplicationException extends Error {
  constructor(message: string) {
    super(`[OrderApplication] ${message}`);
    this.name = 'OrderApplicationException';
  }
}

export class OrderNotFoundAppException extends OrderApplicationException {
  constructor(orderId: string) {
    super(`Order with ID ${orderId} not found.`);
    this.name = 'OrderNotFoundAppException';
  }
}
