import { Injectable } from '@nestjs/common';
import { ShippingEngine } from './shipping-engine.base';
import { ShippingEngineConfiguration } from './shipping-engine.types';

type EngineConstructor = new (config: ShippingEngineConfiguration) => ShippingEngine;

@Injectable()
export class ShippingEngineRegistry {
  private readonly engines = new Map<string, EngineConstructor>();

  register(engineCode: string, engineClass: EngineConstructor): void {
    if (this.engines.has(engineCode)) {
      throw new Error(`ShippingEngine with code ${engineCode} is already registered.`);
    }
    this.engines.set(engineCode, engineClass);
  }

  get(engineCode: string): EngineConstructor {
    const engineClass = this.engines.get(engineCode);
    if (!engineClass) {
      throw new Error(`ShippingEngine with code ${engineCode} is not registered.`);
    }
    return engineClass;
  }
}
