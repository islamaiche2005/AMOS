import { DeliveryType } from '@prisma/client';

export interface ShippingCalculationPayload {
  tenantId: string;
  storeId: string;
  wilayaId?: string;
  deliveryType?: DeliveryType;
  subtotal: number;
  totalWeight?: number;
}

export interface ShippingCalculator {
  name: string;
  calculate(payload: ShippingCalculationPayload): Promise<number>;
}
