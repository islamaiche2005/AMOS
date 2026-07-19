export interface MaestroCreateOrderRequest {
  order_reference: string;
  customer_name: string;
  customer_phone: string;
  destination_address: string;
  destination_city: string;
  destination_zip?: string;
  package_weight: number;
  payment_amount: number;
  cash_on_delivery: boolean;
}

export interface MaestroCreateOrderResponse {
  success: boolean;
  order_id?: string;
  tracking_code?: string;
  label_download_link?: string;
  error_message?: string;
}
