export class InventoryDomainException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InventoryDomainException';
  }
}

export class NegativeStockException extends InventoryDomainException {
  constructor(message: string = 'Stock quantity cannot be negative.') {
    super(message);
    this.name = 'NegativeStockException';
  }
}

export class InsufficientStockException extends InventoryDomainException {
  constructor(message: string = 'Insufficient stock for this operation.') {
    super(message);
    this.name = 'InsufficientStockException';
  }
}

export class ReservationNotFoundException extends InventoryDomainException {
  constructor(reservationId: string) {
    super(`Reservation with ID ${reservationId} not found.`);
    this.name = 'ReservationNotFoundException';
  }
}

export class InvalidMovementException extends InventoryDomainException {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMovementException';
  }
}
