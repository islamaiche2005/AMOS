export interface ShippingResponseMetadata {
  executionTimeMs?: number;
  providerCode: string;
  requestId?: string;
}

export interface ShippingRawResponseContext<T = any> {
  statusCode: number;
  headers: Record<string, string> | Headers;
  rawBody: T;
  metadata: ShippingResponseMetadata;
}

export interface ShippingNormalizedResponse<T = any> {
  success: boolean;
  data?: T;
  errorCode?: string;
  errorMessage?: string;
  metadata: ShippingResponseMetadata;
}
