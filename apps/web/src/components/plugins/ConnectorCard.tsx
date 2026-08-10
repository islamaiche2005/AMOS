import React, { useState } from 'react';
import { Settings, Puzzle, RefreshCw } from 'lucide-react';
import { ConnectorMetadata, integrationsApi } from '@/lib/api/integrations';
import { DESIGN_SYSTEM } from '@/lib/design-system';
import { ConfigureConnectorModal } from './ConfigureConnectorModal';
import { SyncStatusBadge, SyncStatus } from './SyncStatusBadge';

interface ConnectorCardProps {
  connector: ConnectorMetadata;
}

export function ConnectorCard({ connector }: ConnectorCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('IDLE');
  const [syncMessage, setSyncMessage] = useState<string>('');

  const handleSync = async () => {
    setSyncStatus('SYNCING');
    try {
      const res = await integrationsApi.sync(connector.id);
      setSyncStatus(res.success ? 'SUCCESS' : 'ERROR');
      setSyncMessage(res.message || `Synced ${res.syncedRecords} records`);
    } catch (err: any) {
      setSyncStatus('ERROR');
      setSyncMessage(err.response?.data?.message || 'Sync failed');
    }
  };

  return (
    <>
      <div className={`${DESIGN_SYSTEM.colors.card} p-6 flex flex-col h-full hover:shadow-md transition-shadow`}>
        <div className="flex justify-between items-start mb-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
            <Puzzle className="w-6 h-6" />
          </div>
          <span className="bg-gray-100 text-gray-800 text-xs font-medium px-2.5 py-0.5 rounded-full border border-gray-200">
            v{connector.version}
          </span>
        </div>
        
        <h3 className="text-lg font-bold text-gray-900 mb-1">{connector.name}</h3>
        <p className="text-sm text-gray-500 mb-4 flex-grow">
          Provider: <span className="font-medium text-gray-700 capitalize">{connector.provider}</span>
        </p>

        <div className="mb-6 space-y-2">
          <p className="text-xs font-semibold text-gray-900 uppercase tracking-wider">Features</p>
          <div className="flex flex-wrap gap-1">
            {connector.features.map(f => (
              <span key={f} className="text-xs bg-gray-50 text-gray-600 border border-gray-200 px-2 py-0.5 rounded">
                {f.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-auto space-y-4">
          <div className="h-6 flex items-center">
            <SyncStatusBadge status={syncStatus} message={syncMessage} />
          </div>

          <div className="flex items-center space-x-2 pt-4 border-t border-gray-100">
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex-1 flex items-center justify-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:ring-4 focus:ring-gray-100 transition-colors"
            >
              <Settings className="w-4 h-4 mr-2 text-gray-500" />
              Configure
            </button>
            <button
              onClick={handleSync}
              disabled={syncStatus === 'SYNCING'}
              className="flex-1 flex items-center justify-center px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-100 rounded-lg hover:bg-blue-100 focus:ring-4 focus:ring-blue-50 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${syncStatus === 'SYNCING' ? 'animate-spin' : ''}`} />
              Sync Now
            </button>
          </div>
        </div>
      </div>

      <ConfigureConnectorModal
        connector={connector}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setIsModalOpen(false);
          // Optional: toast notification
        }}
      />
    </>
  );
}
