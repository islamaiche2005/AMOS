export class ShipmentCreatedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
    public readonly orderId: string,
  ) {}
}

export class ShipmentAssignedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
    public readonly providerId: string,
  ) {}
}

export class ShipmentLabelGeneratedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
    public readonly trackingNumber: string,
  ) {}
}

export class ShipmentWaitingPickupEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
  ) {}
}

export class ShipmentPickedUpEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
  ) {}
}

export class ShipmentInTransitEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
  ) {}
}

export class ShipmentSortingCenterEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
  ) {}
}

export class ShipmentOutForDeliveryEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
  ) {}
}

export class ShipmentDeliveredEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
    public readonly orderId: string,
  ) {}
}

export class ShipmentDeliveryFailedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
    public readonly reason?: string,
  ) {}
}

export class ShipmentReturnedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
    public readonly orderId: string,
  ) {}
}

export class ShipmentCancelledEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
    public readonly reason?: string,
  ) {}
}

export class ShipmentLostEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
  ) {}
}

export class ShipmentDamagedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
  ) {}
}

export class ShipmentArchivedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly shipmentId: string,
  ) {}
}
