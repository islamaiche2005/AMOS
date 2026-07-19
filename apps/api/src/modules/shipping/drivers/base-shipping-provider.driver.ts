import {
  CreateShipmentRequest,
  CreateShipmentResponse,
  TrackingResponse,
  LabelResponse,
  PickupRequest,
  PickupResponse,
  RateRequest,
  RateResponse,
} from './dto/shipping-provider.dto';
import { ShippingProviderDriver } from './interfaces/shipping-provider-driver.interface';
import {
  ProviderAuthenticationError,
  ProviderValidationError,
} from './errors/shipping-provider.errors';
import {
  ShippingProviderAuthStrategy,
  AuthContext,
} from './auth/shipping-auth.strategy';
import { HttpRequestOptions } from '../http/shipping-http.types';
import { ShippingRequestBuilder } from './execution/shipping-request.builder';

export interface ProviderConfiguration {
  providerCode: string;
  apiBaseUrl?: string;
  credentials?: Record<string, string>;
  testMode: boolean;
}

export abstract class BaseShippingProviderDriver
  implements ShippingProviderDriver
{
  protected constructor(protected readonly config: ProviderConfiguration) {}

  public get providerCode(): string {
    return this.config.providerCode;
  }

  // --- Auth Abstraction ---

  protected abstract getAuthStrategy(): ShippingProviderAuthStrategy;

  protected async applyAuthentication(
    options: HttpRequestOptions = {},
  ): Promise<HttpRequestOptions> {
    const authContext: AuthContext = {
      credentials: this.config.credentials || {},
      providerCode: this.providerCode,
    };
    return this.getAuthStrategy().applyAuth(options, authContext);
  }

  // --- Pipeline Builders ---

  protected createRequestBuilder(): ShippingRequestBuilder {
    return new ShippingRequestBuilder();
  }

  // --- Abstract Interface Methods ---

  abstract createShipment(
    request: CreateShipmentRequest,
  ): Promise<CreateShipmentResponse>;

  abstract cancelShipment(providerShipmentId: string): Promise<boolean>;

  abstract trackShipment(
    providerTrackingNumber: string,
  ): Promise<TrackingResponse[]>;

  abstract generateLabel(providerShipmentId: string): Promise<LabelResponse>;

  abstract schedulePickup(request: PickupRequest): Promise<PickupResponse>;

  abstract calculateRates(request: RateRequest): Promise<RateResponse>;

  // --- Shared Validation Helpers ---

  protected requireConfiguration(keys: string[]): void {
    if (!this.config.credentials) {
      throw new ProviderAuthenticationError(
        'Missing provider credentials configuration',
        this.providerCode,
      );
    }

    for (const key of keys) {
      if (!this.config.credentials[key]) {
        throw new ProviderAuthenticationError(
          `Missing required credential: ${key}`,
          this.providerCode,
        );
      }
    }
  }

  protected validateRequestObject<T>(
    request: T,
    requiredFields: (keyof T)[],
  ): void {
    for (const field of requiredFields) {
      if (
        request[field] === undefined ||
        request[field] === null ||
        request[field] === ''
      ) {
        throw new ProviderValidationError(
          `Missing required request field: ${String(field)}`,
          this.providerCode,
        );
      }
    }
  }

  protected buildUrl(endpoint: string): string {
    if (!this.config.apiBaseUrl) {
      throw new ProviderValidationError(
        'API Base URL is not configured for provider',
        this.providerCode,
      );
    }
    const baseUrl = this.config.apiBaseUrl.replace(/\/$/, '');
    const path = endpoint.replace(/^\//, '');
    return `${baseUrl}/${path}`;
  }
}
