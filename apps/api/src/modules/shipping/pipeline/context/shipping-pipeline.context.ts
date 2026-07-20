import { ShippingOperation } from '../../operations/shipping-operation.types';

export interface ShippingPipelineContext<TPayload = any> {
  tenantId: string;
  courierId: string;
  engineCode: string;
  operation: ShippingOperation;
  payload?: TPayload;
  metadata: Record<string, any>;
}
