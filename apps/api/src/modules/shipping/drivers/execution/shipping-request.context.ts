import { HttpRequestOptions } from '../../http/shipping-http.types';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

export interface ShippingRequestContext {
  url: string;
  method: HttpMethod;
  options: HttpRequestOptions;
  body?: any;
}

export interface PreparedExecutionObject {
  context: ShippingRequestContext;
  providerCode: string;
}
