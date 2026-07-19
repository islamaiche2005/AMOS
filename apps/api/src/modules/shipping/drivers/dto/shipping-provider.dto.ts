export interface CreateShipmentRequest {
  shipmentId: string;
  recipientName: string;
  recipientPhone: string;
  address: string;
  wilaya: string;
  commune: string;
  weight: number;
  codAmount: number;
  isCod: boolean;
  insuredValue?: number;
  notes?: string;
}

export interface CreateShipmentResponse {
  success: boolean;
  providerTrackingNumber?: string;
  providerShipmentId?: string;
  labelUrl?: string;
  message?: string;
}

export interface TrackingResponse {
  status: string;
  description?: string;
  location?: string;
  timestamp: Date;
}

export interface LabelResponse {
  format: string;
  data: string; // Base64 or URL
}

export interface PickupRequest {
  warehouseId: string;
  requestedDate: Date;
  packageCount: number;
  totalWeight: number;
}

export interface PickupResponse {
  success: boolean;
  pickupId?: string;
  confirmationCode?: string;
  scheduledDate?: Date;
  message?: string;
}

export interface RateRequest {
  fromWilaya: string;
  toWilaya: string;
  toCommune: string;
  weight: number;
  isCod: boolean;
}

export interface RateResponse {
  basePrice: number;
  codFee: number;
  insuranceFee: number;
  totalPrice: number;
  currency: string;
  estimatedDeliveryDays?: number;
}
