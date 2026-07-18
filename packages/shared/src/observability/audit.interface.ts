export interface IAuditLogger {
  logAction(action: AuditAction): Promise<void>;
}

export interface AuditAction {
  userId: string;
  tenantId?: string;
  action: string;
  entityName: string;
  entityId?: string;
  metadata?: Record<string, any>;
  timestamp: string;
  ipAddress?: string;
}
