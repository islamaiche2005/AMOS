import { Injectable } from '@nestjs/common';
import { HttpRequestOptions, HttpResponse } from './shipping-http.types';
import {
  ShippingHttpError,
  ShippingHttpNetworkError,
  ShippingHttpServerError,
  ShippingHttpTimeoutError,
  ShippingHttpUnauthorizedError,
} from './shipping-http.errors';

export interface ShippingHttpClientConfig {
  baseUrl: string;
  timeout?: number;
  defaultHeaders?: Record<string, string>;

  // --- Phase 8.8 Extension Placeholders ---
  enableRequestLogging?: boolean;
  retryPolicy?: any;
  circuitBreaker?: any;
  rateLimiter?: any;
}

@Injectable()
export class ShippingHttpClient {
  private readonly config: ShippingHttpClientConfig;

  constructor(config: ShippingHttpClientConfig) {
    this.config = config;
  }

  private buildUrl(
    path: string,
    params?: Record<string, string | number | boolean>,
  ): string {
    const baseUrl = this.config.baseUrl.replace(/\/$/, '');
    const normalizedPath = path.replace(/^\//, '');
    const url = new URL(`${baseUrl}/${normalizedPath}`);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      });
    }

    return url.toString();
  }

  private async execute<T>(
    method: string,
    path: string,
    data?: any,
    options?: HttpRequestOptions,
  ): Promise<HttpResponse<T>> {
    const url = this.buildUrl(path, options?.params);
    const timeout = options?.timeout || this.config.timeout || 10000;

    // --- Extension Point: Rate Limiter ---
    // TODO: Await rate limiter token if configured

    // --- Extension Point: Circuit Breaker ---
    // TODO: Assert circuit is closed before proceeding

    const headers = new Headers(this.config.defaultHeaders);
    if (options?.headers) {
      Object.entries(options?.headers).forEach(([key, value]) => {
        headers.set(key, value);
      });
    }

    if (data && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    // --- Extension Point: Request Logging ---
    // TODO: Log outgoing HTTP request details if enableRequestLogging is true

    // --- Extension Point: Retry Policy ---
    // TODO: Wrap the try-catch block inside a retry mechanism (e.g., exponential backoff)

    try {
      const response = await fetch(url, {
        method,
        headers,
        body: data ? JSON.stringify(data) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const responseContentType = response.headers.get('content-type') || '';
      let responseData: any;

      if (responseContentType.includes('application/json')) {
        try {
          responseData = await response.json();
        } catch {
          responseData = null;
        }
      } else {
        responseData = await response.text();
      }

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new ShippingHttpUnauthorizedError(
            `Unauthorized: ${response.status}`,
            responseData,
          );
        }
        if (response.status >= 500) {
          throw new ShippingHttpServerError(
            `Server error: ${response.status}`,
            response.status,
            responseData,
          );
        }
        throw new ShippingHttpError(
          `HTTP Error: ${response.status}`,
          response.status,
          responseData,
        );
      }

      return {
        data: responseData as T,
        status: response.status,
        headers: response.headers,
      };
    } catch (error: any) {
      clearTimeout(timeoutId);

      if (error instanceof ShippingHttpError) {
        throw error;
      }

      if (error.name === 'AbortError') {
        throw new ShippingHttpTimeoutError(
          `Request timeout after ${timeout}ms`,
        );
      }

      throw new ShippingHttpNetworkError(`Network error: ${error.message}`);
    }
  }

  async get<T>(
    path: string,
    options?: HttpRequestOptions,
  ): Promise<HttpResponse<T>> {
    return this.execute<T>('GET', path, undefined, options);
  }

  async post<T>(
    path: string,
    data?: any,
    options?: HttpRequestOptions,
  ): Promise<HttpResponse<T>> {
    return this.execute<T>('POST', path, data, options);
  }

  async put<T>(
    path: string,
    data?: any,
    options?: HttpRequestOptions,
  ): Promise<HttpResponse<T>> {
    return this.execute<T>('PUT', path, data, options);
  }

  async patch<T>(
    path: string,
    data?: any,
    options?: HttpRequestOptions,
  ): Promise<HttpResponse<T>> {
    return this.execute<T>('PATCH', path, data, options);
  }

  async delete<T>(
    path: string,
    options?: HttpRequestOptions,
  ): Promise<HttpResponse<T>> {
    return this.execute<T>('DELETE', path, undefined, options);
  }
}
