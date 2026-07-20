export interface Money {
  readonly amount: number;
  readonly currency: string; // e.g., DZD
}

export interface Weight {
  readonly value: number;
  readonly unit: 'kg' | 'g';
}

export interface Volume {
  readonly value: number;
  readonly unit: 'm3' | 'cm3';
}

export interface PackageDimensions {
  readonly length: number;
  readonly width: number;
  readonly height: number;
  readonly unit: 'cm' | 'm';
}
