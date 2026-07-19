export type EcotrackCourierCode =
  | 'DHD'
  | 'YALIDINE'
  | 'ZREXPRESS'
  | 'NOEST'
  | 'DEFAULT';

export interface EcotrackCreateShipmentPayload {
  internal_courier?: EcotrackCourierCode;
  reference: string;
  recipient_name: string;
  recipient_phone: string;
  address: string;
  wilaya: string;
  commune: string;
  weight: number;
  cod_amount: number;
  is_cod: boolean;
}

export interface EcotrackCreateShipmentResponse {
  success: boolean;
  tracking_number?: string;
  shipment_id?: string;
  label_url?: string;
  message?: string;
}
