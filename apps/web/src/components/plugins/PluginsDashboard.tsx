'use client';

import React from 'react';
import { PageContainer } from '@/components/dashboard/PageContainer';
import { ContentLayout } from '@/components/dashboard/ContentLayout';
import { SectionHeader } from '@/components/dashboard/SectionHeader';
import { ConnectorMetadata } from '@/lib/api/integrations';
import { ConnectorCard } from './ConnectorCard';
import { Plug, AlertCircle } from 'lucide-react';

interface PluginsDashboardProps {
  connectors: ConnectorMetadata[];
  healthStatus: string;
}

export function PluginsDashboard({ connectors, healthStatus }: PluginsDashboardProps) {
  return (
    <PageContainer>
      <ContentLayout>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8">
          <SectionHeader 
            title="Plugins & Integrations" 
            description="Manage third-party connections and sync services"
          />
          <div className="mt-4 sm:mt-0 flex items-center space-x-2 bg-white px-4 py-2 rounded-lg border border-gray-200 shadow-sm">
            <span className="text-sm text-gray-600 font-medium">Service Health:</span>
            {healthStatus === 'HEALTHY' ? (
              <span className="flex items-center text-sm font-semibold text-green-600">
                <span className="relative flex w-2 h-2 mr-2">
                  <span className="absolute inline-flex w-full h-full bg-green-400 rounded-full opacity-75 animate-ping"></span>
                  <span className="relative inline-flex w-2 h-2 bg-green-500 rounded-full"></span>
                </span>
                Online
              </span>
            ) : (
              <span className="flex items-center text-sm font-semibold text-red-600">
                <AlertCircle className="w-4 h-4 mr-1" />
                Degraded ({healthStatus})
              </span>
            )}
          </div>
        </div>

        {connectors.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-4 bg-white border border-gray-200 border-dashed rounded-xl">
            <div className="p-4 bg-gray-50 rounded-full mb-4">
              <Plug className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">No Plugins Available</h3>
            <p className="text-gray-500 text-center max-w-sm">
              Your system currently has no registered connectors. Contact your administrator or check the integration registry.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {connectors.map(connector => (
              <ConnectorCard key={connector.id} connector={connector} />
            ))}
          </div>
        )}
      </ContentLayout>
    </PageContainer>
  );
}
