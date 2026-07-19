import { HttpRequestOptions } from '../../http/shipping-http.types';

export interface AuthContext {
  credentials: Record<string, string>;
  providerCode: string;
}

export interface ShippingProviderAuthStrategy {
  applyAuth(
    options: HttpRequestOptions,
    context: AuthContext,
  ): Promise<HttpRequestOptions>;
}

export abstract class BaseAuthStrategy implements ShippingProviderAuthStrategy {
  abstract applyAuth(
    options: HttpRequestOptions,
    context: AuthContext,
  ): Promise<HttpRequestOptions>;

  protected mergeHeaders(
    options: HttpRequestOptions,
    newHeaders: Record<string, string>,
  ): HttpRequestOptions {
    return {
      ...options,
      headers: {
        ...(options.headers || {}),
        ...newHeaders,
      },
    };
  }

  protected mergeParams(
    options: HttpRequestOptions,
    newParams: Record<string, string>,
  ): HttpRequestOptions {
    return {
      ...options,
      params: {
        ...(options.params || {}),
        ...newParams,
      },
    };
  }
}
