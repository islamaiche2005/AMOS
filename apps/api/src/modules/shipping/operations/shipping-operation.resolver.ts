import { Injectable } from '@nestjs/common';
import { ShippingEngineFactory } from '../engines/shipping-engine.factory';
import { ShippingEngineConfiguration } from '../engines/shipping-engine.types';
import {
  ShippingOperation,
  ShippingOperationContext,
  ShippingExecutionResult,
  OperationToCapabilityMap,
} from './shipping-operation.types';
import {
  EngineCapabilityException,
  CourierResolutionException,
  EngineExecutionException,
} from './shipping-operation.exceptions';

@Injectable()
export class ShippingOperationResolver {
  constructor(private readonly factory: ShippingEngineFactory) {}

  public async execute<TPayload = any, TData = any>(
    context: ShippingOperationContext<TPayload>,
  ): Promise<ShippingExecutionResult<TData>> {
    // 1. Resolve Courier Configuration (Database abstraction placeholder)
    const config = await this.resolveCourierConfig(context.tenantId, context.courierId);

    // 2. Resolve Engine Instance via Factory
    const engine = this.factory.create(config);

    // 3. Verify Capability
    const requiredCapability = OperationToCapabilityMap[context.operation];
    if (!engine.hasCapability(requiredCapability)) {
      throw new EngineCapabilityException(engine.engineCode, requiredCapability);
    }

    // 4. Execute Operation
    try {
      let data: any;

      switch (context.operation) {
        case ShippingOperation.CreateShipment:
          data = await engine.createShipment(context.payload);
          break;
        case ShippingOperation.CancelShipment:
          data = await engine.cancelShipment(context.payload as unknown as string);
          break;
        case ShippingOperation.TrackShipment:
          data = await engine.trackShipment(context.payload as unknown as string);
          break;
        case ShippingOperation.PrintLabel:
          data = await engine.generateLabel(context.payload as unknown as string);
          break;
        case ShippingOperation.PickupRequest:
          data = await engine.schedulePickup(context.payload);
          break;
        case ShippingOperation.EstimatePrice:
          data = await engine.calculateRates(context.payload);
          break;
        // GetCities & GetOffices implementations are pending in base engine, skipping for placeholder
        default:
          throw new EngineExecutionException(
            `Operation mapping not implemented in resolver: ${context.operation}`,
            engine.engineCode,
            context.operation,
          );
      }

      // 5. Return Unified Result
      return {
        success: true,
        operation: context.operation,
        data,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      return {
        success: false,
        operation: context.operation,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Internal DB Abstraction Placeholder
   * Simulates fetching a courier record and mapping it to engine configuration.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private async resolveCourierConfig(tenantId: string, courierId: string): Promise<ShippingEngineConfiguration> {
    if (!courierId) {
      throw new CourierResolutionException('Undefined Courier ID');
    }
    
    // Future DB retrieval logic goes here
    return {
      engineCode: 'PLACEHOLDER_ENGINE',
      courierCode: courierId,
      baseUrl: 'https://api.placeholder.com',
      authentication: {},
      timeout: 5000,
      capabilities: [],
    };
  }
}
