export class OrderCompletedEvent {
  constructor(public readonly orderId: string) {}
}

export class OrderCreatedEvent {
  constructor(public readonly orderId: string) {}
}

export class OrderCancelledEvent {
  constructor(public readonly orderId: string) {}
}
