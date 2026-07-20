import { ShippingPipelineMiddleware, NextFunction } from '../interfaces/shipping-pipeline.middleware';
import { ShippingPipelineContext } from '../context/shipping-pipeline.context';

export abstract class BasePipelineMiddleware implements ShippingPipelineMiddleware {
  public abstract get name(): string;

  public async execute<TResult = any>(
    context: ShippingPipelineContext,
    next: NextFunction<TResult>,
  ): Promise<TResult> {
    return next();
  }
}
