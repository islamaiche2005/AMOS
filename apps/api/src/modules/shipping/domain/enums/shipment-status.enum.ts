export enum ShipmentStatus {
  Pending = 'PENDING',
  ReadyForPickup = 'READY_FOR_PICKUP',
  PickedUp = 'PICKED_UP',
  InTransit = 'IN_TRANSIT',
  OutForDelivery = 'OUT_FOR_DELIVERY',
  Delivered = 'DELIVERED',
  FailedDelivery = 'FAILED_DELIVERY',
  Returning = 'RETURNING',
  Returned = 'RETURNED',
  Canceled = 'CANCELED',
  Unknown = 'UNKNOWN',
}
