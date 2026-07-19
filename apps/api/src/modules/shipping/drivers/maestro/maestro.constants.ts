export const MAESTRO_PROVIDER_CODE = 'MAESTRO';

export const MAESTRO_ENDPOINTS = {
  CREATE_SHIPMENT: '/v1/orders',
  TRACK_SHIPMENT: '/v1/orders/tracking',
  CANCEL_SHIPMENT: '/v1/orders/cancel',
  GENERATE_LABEL: '/v1/orders/label',
  SCHEDULE_PICKUP: '/v1/pickups/schedule',
  CALCULATE_RATES: '/v1/pricing/estimate',
} as const;
