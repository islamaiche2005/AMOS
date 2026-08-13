export interface FulfillmentCenterScope {
  tenantId: string;
  storeId: string;
  userId: string;
  membershipId: string;
}

export interface FulfillmentQuantityInput {
  orderItemId: string;
  quantity: number;
  operationalNote?: string;
}

export interface FulfillmentShortageInput {
  orderItemId: string;
  shortageQuantity: number;
  shortageReason?: string;
  operationalNote?: string;
}
