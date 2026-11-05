import React from 'react';
import { cookies } from 'next/headers';
import { integrationsServerApi } from '@/lib/api/integrations-server';
import { PluginsDashboard } from '@/components/plugins/PluginsDashboard';

export default async function PluginsPage() {
  const cookieStore = cookies();
  const allCookies = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join('; ');

  const headers: Record<string, string> = { Cookie: allCookies };

  // Fetch connectors and health status concurrently
  const [connectors, health] = await Promise.all([
    integrationsServerApi.getConnectors(headers).catch(() => []),
    integrationsServerApi.checkHealth(headers).catch(() => ({ status: 'UNKNOWN' }))
  ]);

  return (
    <PluginsDashboard 
      connectors={connectors} 
      healthStatus={health.status} 
    />
  );
}
