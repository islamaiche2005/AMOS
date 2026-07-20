import { Injectable } from '@nestjs/common';
import { ShippingMapperRegistry } from './shipping-mapper.registry';
import { ShippingEngineMapper } from '../interfaces/shipping-engine.mapper';
import { ShippingMappingException } from '../exceptions/shipping-mapping.exceptions';

@Injectable()
export class ShippingMapperFactory {
  constructor(private readonly registry: ShippingMapperRegistry) {}

  getMapper(engineCode: string): ShippingEngineMapper {
    const mapper = this.registry.get(engineCode);
    if (!mapper) {
      throw new ShippingMappingException(
        `No mapper registered for engine ${engineCode}`,
        engineCode,
        'EngineMapper',
      );
    }
    return mapper;
  }
}
