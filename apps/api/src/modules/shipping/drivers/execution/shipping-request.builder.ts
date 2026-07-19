import {
  ShippingRequestContext,
  HttpMethod,
} from './shipping-request.context';

export class ShippingRequestBuilder {
  private url?: string;
  private method: HttpMethod = 'GET';
  private headers: Record<string, string> = {};
  private queryParams: Record<string, string | number | boolean> = {};
  private timeout?: number;
  private body?: any;

  setUrl(url: string): this {
    this.url = url;
    return this;
  }

  setMethod(method: HttpMethod): this {
    this.method = method;
    return this;
  }

  addHeader(key: string, value: string): this {
    this.headers[key] = value;
    return this;
  }

  addHeaders(headers: Record<string, string>): this {
    this.headers = { ...this.headers, ...headers };
    return this;
  }

  addQueryParam(key: string, value: string | number | boolean): this {
    this.queryParams[key] = value;
    return this;
  }

  addQueryParams(params: Record<string, string | number | boolean>): this {
    this.queryParams = { ...this.queryParams, ...params };
    return this;
  }

  setTimeout(timeout: number): this {
    this.timeout = timeout;
    return this;
  }

  setBody(body: any): this {
    this.body = body;
    return this;
  }

  build(): ShippingRequestContext {
    if (!this.url) {
      throw new Error('URL is required to build a shipping request');
    }

    return {
      url: this.url,
      method: this.method,
      body: this.body,
      options: {
        headers: this.headers,
        params: this.queryParams,
        timeout: this.timeout,
      },
    };
  }
}
