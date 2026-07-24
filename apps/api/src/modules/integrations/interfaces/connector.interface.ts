import { IntegrationCredential, IntegrationConnector } from '@prisma/client';

export interface ConnectorMetadata {
  id: string;
  name: string;
  provider: string;
  version: string;
  features: string[];
  oauthScopes?: string[];
  authType: 'OAUTH2' | 'API_KEY' | 'WEBHOOK_ONLY';
}

export interface SyncContext {
  tenantId: string;
  connectorId: string;
  credentials: IntegrationCredential[];
  lastSyncAt?: Date;
  jobId?: string;
  options?: any;
}

export interface SyncResult {
  success: boolean;
  syncedRecords: number;
  message?: string;
  nextCursor?: string;
  error?: any;
}

export interface HealthStatus {
  status: 'HEALTHY' | 'WARNING' | 'ERROR' | 'DISCONNECTED';
  latencyMs: number;
  message?: string;
}

export interface IConnector {
  getId(): string;
  getMetadata(): ConnectorMetadata;
  
  // Authentication & Credentials
  authenticate(payload: any): Promise<IntegrationCredential>;
  refreshToken(credential: IntegrationCredential): Promise<IntegrationCredential>;
  
  // Synchronization
  sync(context: SyncContext): Promise<SyncResult>;
  
  // Webhooks
  verifyWebhookSignature(payload: any, signature: string, secret?: string): boolean;
  handleWebhook(payload: any): Promise<void>;
  
  // Monitoring
  checkHealth(credential?: IntegrationCredential): Promise<HealthStatus>;
}
