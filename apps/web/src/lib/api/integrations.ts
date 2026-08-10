import { apiClient } from '../api-client';

export interface ConnectorMetadata {
  id: string;
  name: string;
  provider: string;
  version: string;
  features: string[];
  oauthScopes?: string[];
  authType: 'OAUTH2' | 'API_KEY' | 'WEBHOOK_ONLY';
}

export interface SyncResult {
  success: boolean;
  syncedRecords: number;
  message?: string;
}

export const integrationsApi = {
  async getConnectors(): Promise<ConnectorMetadata[]> {
    const res = await apiClient.get('/integrations/connectors');
    return res.data;
  },

  async authenticate(connectorId: string, payload: Record<string, any>): Promise<any> {
    const res = await apiClient.post(`/integrations/${connectorId}/auth`, payload);
    return res.data;
  },

  async sync(connectorId: string): Promise<SyncResult> {
    const res = await apiClient.post(`/integrations/${connectorId}/sync`);
    return res.data;
  },

  async checkHealth(): Promise<{ status: string }> {
    const res = await apiClient.get('/integrations/health');
    return res.data;
  }
};
