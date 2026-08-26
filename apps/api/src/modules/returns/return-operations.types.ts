export interface ReturnOperationsScope {
  tenantId: string;
  storeId: string;
  userId?: string;
  membershipId?: string;
}

export type SupportedInspectionDisposition = 'RESTOCK' | 'DAMAGED';
