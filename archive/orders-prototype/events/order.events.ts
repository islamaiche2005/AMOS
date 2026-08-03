export class OrderCreatedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly storeId: string,
    public readonly orderId: string,
    public readonly orderNumber: string,
  ) {}
}

export class OrderConfirmedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly storeId: string,
    public readonly orderId: string,
  ) {}
}

export class OrderPackedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly storeId: string,
    public readonly orderId: string,
  ) {}
}

export class OrderShippedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly storeId: string,
    public readonly orderId: string,
  ) {}
}

export class OrderDeliveredEvent {
  constructor(
    public readonly tenantId: string,
    public readonly storeId: string,
    public readonly orderId: string,
  ) {}
}

export class OrderCancelledEvent {
  constructor(
    public readonly tenantId: string,
    public readonly storeId: string,
    public readonly orderId: string,
    public readonly reason?: string,
  ) {}
}

export class OrderReturnedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly storeId: string,
    public readonly orderId: string,
  ) {}
}

export class OrderCompletedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly storeId: string,
    public readonly orderId: string,
  ) {}
}
