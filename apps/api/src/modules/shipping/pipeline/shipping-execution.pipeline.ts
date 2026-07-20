import { Injectable } from '@nestjs/common';
import { ShippingPipelineMiddleware, NextFunction } from './interfaces/shipping-pipeline.middleware';
import { ShippingPipelineContext } from './context/shipping-pipeline.context';

@Injectable()
export class ShippingExecutionPipeline {
  private readonly middlewares: ShippingPipelineMiddleware[] = [];

  public use(middleware: ShippingPipelineMiddleware): void {
    this.middlewares.push(middleware);
  }

  public async execute<TResult = any>(
    context: ShippingPipelineContext,
    finalHandler: NextFunction<TResult>,
  ): Promise<TResult> {
    let index = -1;

    const dispatch = async (i: number): Promise<TResult> => {
      if (i <= index) {
        throw new Error('next() called multiple times in pipeline');
      }
      index = i;

      if (i === this.middlewares.length) {
        return finalHandler();
      }

      const middleware = this.middlewares[i];
      return middleware.execute(context, () => dispatch(i + 1));
    };

    return dispatch(0);
  }
}
