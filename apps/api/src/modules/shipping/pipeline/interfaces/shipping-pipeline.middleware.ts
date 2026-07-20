import { ShippingPipelineContext } from '../context/shipping-pipeline.context';

export type NextFunction<TResult = any> = () => Promise<TResult>;

export interface ShippingPipelineMiddleware {
  readonly name: string;
  execute<TResult = any>(context: ShippingPipelineContext, next: NextFunction<TResult>): Promise<TResult>;
}
