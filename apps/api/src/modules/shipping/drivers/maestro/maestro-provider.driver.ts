import { Injectable } from '@nestjs/common';
import {
  BaseShippingProviderDriver,
  ProviderConfiguration,
} from '../base-shipping-provider.driver';
import { MAESTRO_PROVIDER_CODE } from './maestro.constants';

@Injectable()
export class MaestroProviderDriver extends BaseShippingProviderDriver {
  constructor(config: ProviderConfiguration) {
    super({
      ...config,
      providerCode: MAESTRO_PROVIDER_CODE,
    });
  }

  protected getAuthStrategy(): any {
    throw new Error('Not implemented: Phase 9.x CourierDZ Analysis pending');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async createShipment(request: any): Promise<any> {
    throw new Error('Not implemented: Phase 9.x CourierDZ Analysis pending');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async cancelShipment(providerShipmentId: string): Promise<boolean> {
    throw new Error('Not implemented: Phase 9.x CourierDZ Analysis pending');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async trackShipment(providerTrackingNumber: string): Promise<any[]> {
    throw new Error('Not implemented: Phase 9.x CourierDZ Analysis pending');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async generateLabel(providerShipmentId: string): Promise<any> {
    throw new Error('Not implemented: Phase 9.x CourierDZ Analysis pending');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async schedulePickup(request: any): Promise<any> {
    throw new Error('Not implemented: Phase 9.x CourierDZ Analysis pending');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async calculateRates(request: any): Promise<any> {
    throw new Error('Not implemented: Phase 9.x CourierDZ Analysis pending');
  }
}
