export class InventoryReservedEvent {
  constructor(public readonly tenantId: string, public readonly orderId: string, public readonly reservations: string[]) {}
}

export class InventoryReleasedEvent {
  constructor(public readonly tenantId: string, public readonly orderId: string, public readonly reservations: string[]) {}
}

export class InventoryConsumedEvent {
  constructor(public readonly tenantId: string, public readonly orderId: string, public readonly movements: string[]) {}
}