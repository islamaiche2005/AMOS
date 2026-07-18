export class PaymentCreatedEvent {
  constructor(public readonly tenantId: string, public readonly paymentId: string, public readonly orderId: string) {}
}

export class PaymentStatusChangedEvent {
  constructor(public readonly tenantId: string, public readonly paymentId: string, public readonly orderId: string, public readonly oldStatus: string, public readonly newStatus: string) {}
}

export class PaymentCapturedEvent {
  constructor(public readonly tenantId: string, public readonly paymentId: string, public readonly transactionId: string) {}
}

export class PaymentRefundedEvent {
  constructor(public readonly tenantId: string, public readonly paymentId: string, public readonly transactionId: string) {}
}

export class PaymentFailedEvent {
  constructor(public readonly tenantId: string, public readonly paymentId: string, public readonly transactionId: string) {}
}

export class PaymentAdjustedEvent {
  constructor(public readonly tenantId: string, public readonly paymentId: string, public readonly transactionId: string) {}
}

export class PaymentWriteOffEvent {
  constructor(public readonly tenantId: string, public readonly paymentId: string, public readonly transactionId: string) {}
}

export class PaymentChargebackEvent {
  constructor(public readonly tenantId: string, public readonly paymentId: string, public readonly transactionId: string) {}
}