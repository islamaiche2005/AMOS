import { Injectable, Logger } from '@nestjs/common';
import { HttpRequestOptions, HttpResponse } from './shipping-http.types';
import {
  ShippingHttpError,
  ShippingHttpNetworkError,
  ShippingHttpServerError,
  ShippingHttpTimeoutError,
  ShippingHttpUnauthorizedError,
} from './shipping-http.errors';
import { safePersistedErrorMessage } from '../../../common/security/safe-persisted-error';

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
  private readonly logger = new Logger(ShippingHttpClient.name);

  // Circuit Breaker State
  private failures = 0;
  private lastFailureTime = 0;
  private readonly maxFailures = 5;
  private readonly resetTimeout = 30000;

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

    // --- Extension Point: Circuit Breaker ---
    if (this.failures >= this.maxFailures) {
      const now = Date.now();
      if (now - this.lastFailureTime < this.resetTimeout) {
        throw new Error(`Circuit breaker open. Too many failures.`);
      }
      // Half-open: allow to proceed
    }

    const headers = new Headers(this.config.defaultHeaders);
    if (options?.headers) {
      Object.entries(options?.headers).forEach(([key, value]) => {
        headers.set(key, value);
      });
    }

    if (data && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    if (this.config.enableRequestLogging) {
      this.logger.log('Shipping provider request', {
        method,
        providerHost: new URL(url).host,
      });
    }

    const maxRetries = 3;
    let attempt = 0;

    while (attempt <= maxRetries) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      try {
        const startedAt = Date.now();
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

        if (this.config.enableRequestLogging) {
          this.logger.log('Shipping provider response', {
            method,
            providerHost: new URL(url).host,
            status: response.status,
            durationMs: Date.now() - startedAt,
          });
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

        // Success: Reset circuit breaker
        this.failures = 0;
        return {
          data: responseData as T,
          status: response.status,
          headers: response.headers,
        };
      } catch (error: any) {
        clearTimeout(timeoutId);

        if (error.name === 'AbortError' || error instanceof ShippingHttpServerError || error instanceof ShippingHttpNetworkError || (!error.status)) {
          // Retryable error
          this.failures++;
          this.lastFailureTime = Date.now();
          
          if (attempt >= maxRetries) {
            if (error.name === 'AbortError') {
              throw new ShippingHttpTimeoutError(`Request timeout after ${timeout}ms`);
            }
            throw new ShippingHttpNetworkError(`Network/Server error: ${safePersistedErrorMessage(error)}`);
          }
          attempt++;
          const backoff = Math.pow(2, attempt) * 1000;
          this.logger.warn(`Attempt ${attempt} failed. Retrying in ${backoff}ms...`);
          await new Promise(res => setTimeout(res, backoff));
        } else {
          // Non-retryable error (e.g. 400 Bad Request)
          if (error instanceof ShippingHttpError) {
            throw error;
          }
          throw new ShippingHttpNetworkError(`Network error: ${safePersistedErrorMessage(error)}`);
        }
      }
    }
    
    throw new Error('Unreachable code block in execute');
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
