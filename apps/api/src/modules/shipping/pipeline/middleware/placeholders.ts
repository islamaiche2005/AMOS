import { Injectable } from '@nestjs/common';
import { BasePipelineMiddleware } from './base-pipeline.middleware';
import { ShippingPipelineContext } from '../context/shipping-pipeline.context';
import { NextFunction } from '../interfaces/shipping-pipeline.middleware';

@Injectable()
export class LoggingMiddleware extends BasePipelineMiddleware {
  public get name(): string { return 'LoggingMiddleware'; }
  public async execute<TResult = any>(context: ShippingPipelineContext, next: NextFunction<TResult>): Promise<TResult> {
    return super.execute(context, next);
  }
}

@Injectable()
export class MetricsMiddleware extends BasePipelineMiddleware {
  public get name(): string { return 'MetricsMiddleware'; }
  public async execute<TResult = any>(context: ShippingPipelineContext, next: NextFunction<TResult>): Promise<TResult> {
    return super.execute(context, next);
  }
}

@Injectable()
export class RetryMiddleware extends BasePipelineMiddleware {
  public get name(): string { return 'RetryMiddleware'; }
  public async execute<TResult = any>(context: ShippingPipelineContext, next: NextFunction<TResult>): Promise<TResult> {
    return super.execute(context, next);
  }
}

@Injectable()
export class TimeoutMiddleware extends BasePipelineMiddleware {
  public get name(): string { return 'TimeoutMiddleware'; }
  public async execute<TResult = any>(context: ShippingPipelineContext, next: NextFunction<TResult>): Promise<TResult> {
    return super.execute(context, next);
  }
}

@Injectable()
export class TracingMiddleware extends BasePipelineMiddleware {
  public get name(): string { return 'TracingMiddleware'; }
  public async execute<TResult = any>(context: ShippingPipelineContext, next: NextFunction<TResult>): Promise<TResult> {
    return super.execute(context, next);
  }
}

@Injectable()
export class AuditMiddleware extends BasePipelineMiddleware {
  public get name(): string { return 'AuditMiddleware'; }
  public async execute<TResult = any>(context: ShippingPipelineContext, next: NextFunction<TResult>): Promise<TResult> {
    return super.execute(context, next);
  }
}

@Injectable()
export class CircuitBreakerMiddleware extends BasePipelineMiddleware {
  public get name(): string { return 'CircuitBreakerMiddleware'; }
  public async execute<TResult = any>(context: ShippingPipelineContext, next: NextFunction<TResult>): Promise<TResult> {
    return super.execute(context, next);
  }
}
