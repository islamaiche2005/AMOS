import { Injectable } from '@nestjs/common';
import { ShippingProviderDriver } from './interfaces/shipping-provider-driver.interface';
import { ProviderUnavailableError } from './errors/shipping-provider.errors';

@Injectable()
export class DriverRegistry {
  private readonly drivers = new Map<string, ShippingProviderDriver>();

  register(providerCode: string, driver: ShippingProviderDriver): void {
    this.drivers.set(providerCode, driver);
  }

  getDriver(providerCode: string): ShippingProviderDriver {
    const driver = this.drivers.get(providerCode);
    if (!driver) {
      throw new ProviderUnavailableError(
        `Driver not found for provider: ${providerCode}`,
        providerCode,
      );
    }
    return driver;
  }
}
