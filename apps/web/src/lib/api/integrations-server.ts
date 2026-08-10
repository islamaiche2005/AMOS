import { ConnectorMetadata } from './integrations';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export const integrationsServerApi = {
  async getConnectors(headers: Record<string, string>): Promise<ConnectorMetadata[]> {
    const res = await fetch(`${API_URL}/integrations/connectors`, {
      headers: { ...headers },
      cache: 'no-store',
    });
    
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) return [];
      throw new Error(`Failed to fetch connectors: ${res.statusText}`);
    }
    
    const json = await res.json();
    return json.data || [];
  },
  
  async checkHealth(headers: Record<string, string>): Promise<{ status: string }> {
    const res = await fetch(`${API_URL}/integrations/health`, {
      headers: { ...headers },
      cache: 'no-store',
    });
    
    if (!res.ok) {
      return { status: 'ERROR' };
    }
    
    const json = await res.json();
    return json.data || { status: 'UNKNOWN' };
  }
};
