import { Injectable } from '@nestjs/common';
import { ShippingEngineRegistry } from './shipping-engine.registry';
import { ShippingEngine } from './shipping-engine.base';
import { ShippingEngineConfiguration } from './shipping-engine.types';

@Injectable()
export class ShippingEngineFactory {
  constructor(private readonly registry: ShippingEngineRegistry) {}

  create(config: ShippingEngineConfiguration): ShippingEngine {
    const EngineClass = this.registry.get(config.engineCode);
    return new EngineClass(config);
  }
}
