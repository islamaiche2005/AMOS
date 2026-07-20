import React from 'react';
import { Loader2, AlertCircle, FileX } from 'lucide-react';
import { DESIGN_SYSTEM } from '@/lib/design-system';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ElementType;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, icon: Icon = FileX, action }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center p-12 text-center border-2 border-dashed ${DESIGN_SYSTEM.colors.border} ${DESIGN_SYSTEM.radius.default} bg-gray-50/50`}>
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 mb-4">
        <Icon className="h-6 w-6 text-gray-400" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
      <p className={`mt-2 mb-6 max-w-sm text-sm ${DESIGN_SYSTEM.colors.muted}`}>
        {description}
      </p>
      {action && <div>{action}</div>}
    </div>
  );
}

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center p-12 w-full h-full min-h-[400px]">
      <Loader2 className="h-8 w-8 animate-spin text-gray-400 mb-4" />
      <p className={`text-sm ${DESIGN_SYSTEM.colors.muted}`}>{message}</p>
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ title = 'Error', message, onRetry }: ErrorStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center p-12 text-center border ${DESIGN_SYSTEM.colors.border} ${DESIGN_SYSTEM.radius.default} bg-red-50/50`}>
      <AlertCircle className="h-10 w-10 text-red-500 mb-4" />
      <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
      <p className="mt-2 mb-6 max-w-sm text-sm text-red-600">
        {message}
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium hover:bg-gray-50"
        >
          Try Again
        </button>
      )}
    </div>
  );
}
