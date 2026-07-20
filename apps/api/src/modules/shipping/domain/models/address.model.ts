export interface ShippingCountry {
  readonly code: string; // e.g., 'DZ'
  readonly name: string;
}

export interface ShippingCity {
  readonly id: string;
  readonly name: string;
  readonly zipCode?: string;
}

export interface ShippingAddress {
  readonly country: ShippingCountry;
  readonly city: ShippingCity;
  readonly streetLine1: string;
  readonly streetLine2?: string;
  readonly latitude?: number;
  readonly longitude?: number;
}

export interface DeliveryOffice {
  readonly id: string;
  readonly name: string;
  readonly address: ShippingAddress;
  readonly contactPhone?: string;
  readonly isActive: boolean;
}

export interface AddressValidationResult {
  readonly isValid: boolean;
  readonly errors: string[];
  readonly suggestedAddress?: ShippingAddress;
}
