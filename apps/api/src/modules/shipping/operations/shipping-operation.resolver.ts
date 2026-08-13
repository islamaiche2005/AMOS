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
import { ShippingExecutionPipeline } from '../pipeline/shipping-execution.pipeline';
import { ShippingPipelineContext } from '../pipeline/context/shipping-pipeline.context';
import { safePersistedErrorMessage } from '../../../common/security/safe-persisted-error';

@Injectable()
export class ShippingOperationResolver {
  constructor(
    private readonly factory: ShippingEngineFactory,
    private readonly pipeline: ShippingExecutionPipeline,
  ) {}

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

    // 4. Execute via Pipeline
    try {
      const pipelineContext: ShippingPipelineContext = {
        tenantId: context.tenantId,
        courierId: context.courierId,
        engineCode: engine.engineCode,
        operation: context.operation,
        payload: context.payload,
        metadata: {},
      };

      const data = await this.pipeline.execute<TData>(pipelineContext, async () => {
        switch (context.operation) {
          case ShippingOperation.CreateShipment:
            return await engine.createShipment(context.payload);
          case ShippingOperation.CancelShipment:
            return await engine.cancelShipment(context.payload as unknown as string);
          case ShippingOperation.TrackShipment:
            return await engine.trackShipment(context.payload as unknown as string);
          case ShippingOperation.PrintLabel:
            return await engine.generateLabel(context.payload as unknown as string);
          case ShippingOperation.PickupRequest:
            return await engine.schedulePickup(context.payload);
          case ShippingOperation.EstimatePrice:
            return await engine.calculateRates(context.payload);
          default:
            throw new EngineExecutionException(
              `Operation mapping not implemented in resolver: ${context.operation}`,
              engine.engineCode,
              context.operation,
            );
        }
      });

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
        error: safePersistedErrorMessage(error),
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
