export const ECOTRACK_PROVIDER_CODE = 'ECOTRACK';

export const ECOTRACK_ENDPOINTS = {
  CREATE_SHIPMENT: '/v1/shipments',
  TRACK_SHIPMENT: '/v1/shipments/track',
  CANCEL_SHIPMENT: '/v1/shipments/cancel',
  GENERATE_LABEL: '/v1/shipments/label',
  SCHEDULE_PICKUP: '/v1/pickups',
  CALCULATE_RATES: '/v1/rates',
} as const;
