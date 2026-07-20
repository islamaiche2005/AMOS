// TODO: These are temporary frontend types for the Orders Dashboard.
// They will be moved to packages/contracts in a future shared-contract phase.

export interface OrderFinancialSummaryResponseDto {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
}

export interface OrderTimelineEventResponseDto {
  state: string;
  timestamp: string;
  actor: string;
  reason: string;
}

export interface OrderResponseDto {
  id: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  wilaya: string;
  currentState: string;
  financialSummary: OrderFinancialSummaryResponseDto;
  timeline: OrderTimelineEventResponseDto[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}
