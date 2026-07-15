import { QueuePriority } from './queue-priority.enum';

export interface JobMetadata {
  source?: string;
  requestId?: string;
  triggeredBy?: string;
  ip?: string;
  tags?: string[];
}

export interface JobEnvelope<T = any> {
  id: string;
  type: string;
  schemaVersion: string;
  correlationId: string;
  tenantId?: string;
  storeId?: string;
  userId?: string;
  priority: QueuePriority;
  createdAt: string;
  metadata: JobMetadata;
  payload: T;
}
