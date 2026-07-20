import { Injectable } from '@nestjs/common';
import { ShippingEngineMapper } from '../interfaces/shipping-engine.mapper';

@Injectable()
export class ShippingMapperRegistry {
  private readonly mappers = new Map<string, ShippingEngineMapper>();

  register(engineCode: string, mapper: ShippingEngineMapper): void {
    if (this.mappers.has(engineCode)) {
      throw new Error(`Mapper for engine ${engineCode} is already registered.`);
    }
    this.mappers.set(engineCode, mapper);
  }

  get(engineCode: string): ShippingEngineMapper | undefined {
    return this.mappers.get(engineCode);
  }
}
