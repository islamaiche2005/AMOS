export interface ConnectorMetadata {
  id: string;
  name: string;
  provider: string;
  version: string;
  features: string[];
  oauthScopes?: string[];
  authType: 'OAUTH2' | 'API_KEY' | 'WEBHOOK_ONLY';
}

export interface ConnectorAuthenticationResult {
  accountId?: string | null;
  accountName?: string | null;
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  scopes?: string | null;
  metadata?: Record<string, unknown>;
}

export interface ConnectorCredential {
  id: string;
  tenantId: string;
  connectorId: string;
  accountId?: string | null;
  accountName?: string | null;
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  scopes?: string | null;
  metadata?: unknown;
}

export interface ConnectorTokenRefreshResult {
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  scopes?: string | null;
}

export interface SafeCredentialView {
  id: string;
  tenantId: string;
  connectorId: string;
  accountId: string | null;
  accountName: string | null;
  expiresAt: Date | null;
  scopes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SyncContext {
  tenantId: string;
  connectorId: string;
  credentials: ConnectorCredential[];
  lastSyncAt?: Date;
  jobId?: string;
  options?: unknown;
}

export interface SyncResult {
  success: boolean;
  syncedRecords: number;
  message?: string;
  nextCursor?: string;
  error?: unknown;
}

export interface HealthStatus {
  status: 'HEALTHY' | 'WARNING' | 'ERROR' | 'DISCONNECTED';
  latencyMs: number;
  message?: string;
}

export interface IConnector {
  getId(): string;
  getMetadata(): ConnectorMetadata;
  authenticate(payload: unknown): Promise<ConnectorAuthenticationResult>;
  refreshToken(credential: ConnectorCredential): Promise<ConnectorTokenRefreshResult>;
  sync(context: SyncContext): Promise<SyncResult>;
  verifyWebhookSignature(payload: unknown, signature: string, secret?: string): boolean;
  handleWebhook(payload: unknown): Promise<void>;
  checkHealth(credential?: ConnectorCredential): Promise<HealthStatus>;
}
