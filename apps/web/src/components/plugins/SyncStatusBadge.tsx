import React from 'react';
import { RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { DESIGN_SYSTEM } from '@/lib/design-system';

export type SyncStatus = 'IDLE' | 'SYNCING' | 'SUCCESS' | 'ERROR';

interface SyncStatusBadgeProps {
  status: SyncStatus;
  message?: string;
}

export function SyncStatusBadge({ status, message }: SyncStatusBadgeProps) {
  if (status === 'IDLE') return null;

  const styles = {
    SYNCING: 'bg-blue-50 text-blue-700 border-blue-200',
    SUCCESS: 'bg-green-50 text-green-700 border-green-200',
    ERROR: 'bg-red-50 text-red-700 border-red-200',
  };

  const icons = {
    SYNCING: <RefreshCw className="w-3 h-3 mr-1 animate-spin" />,
    SUCCESS: <CheckCircle2 className="w-3 h-3 mr-1" />,
    ERROR: <AlertCircle className="w-3 h-3 mr-1" />,
  };

  const text = {
    SYNCING: 'Syncing in progress...',
    SUCCESS: message || 'Sync successful',
    ERROR: message || 'Sync failed',
  };

  return (
    <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status]} ${DESIGN_SYSTEM.transitions.default}`}>
      {icons[status]}
      {text[status]}
    </div>
  );
}
