import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface LoadingStateProps {
  mode?: 'spinner' | 'skeleton' | 'table' | 'card' | 'page';
  text?: string;
  className?: string;
}

export function LoadingState({ mode = 'spinner', text = 'جاري التحميل...', className }: LoadingStateProps) {
  if (mode === 'page') {
    return (
      <div className={cn("flex flex-col items-center justify-center min-h-[60vh]", className)} role="status" aria-label="Loading page">
        <Loader2 className="w-10 h-10 animate-spin text-brand-600 dark:text-brand-500 mb-4" />
        <p className="text-sm font-medium text-surface-500 dark:text-surface-400">{text}</p>
      </div>
    );
  }

  if (mode === 'table') {
    return (
      <div className={cn("w-full border border-surface-200 dark:border-surface-800 rounded-lg overflow-hidden bg-white dark:bg-surface-900 animate-pulse", className)} role="status" aria-label="Loading table">
        <div className="h-12 bg-surface-100 dark:bg-surface-800/50 border-b border-surface-200 dark:border-surface-800"></div>
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex p-4 border-b border-surface-100 dark:border-surface-800/50 last:border-0 gap-4">
            <div className="h-4 bg-surface-200 dark:bg-surface-800 rounded w-1/4"></div>
            <div className="h-4 bg-surface-200 dark:bg-surface-800 rounded w-1/4"></div>
            <div className="h-4 bg-surface-200 dark:bg-surface-800 rounded w-1/4"></div>
            <div className="h-4 bg-surface-200 dark:bg-surface-800 rounded w-1/4"></div>
          </div>
        ))}
      </div>
    );
  }

  if (mode === 'card') {
    return (
      <div className={cn("overflow-hidden rounded-xl bg-white dark:bg-surface-900 shadow-sm border border-surface-100 dark:border-surface-800 p-5 animate-pulse", className)} role="status" aria-label="Loading card">
        <div className="flex items-center justify-between">
          <div className="h-4 w-24 bg-surface-200 dark:bg-surface-800 rounded"></div>
          <div className="h-10 w-10 bg-surface-200 dark:bg-surface-800 rounded-lg"></div>
        </div>
        <div className="mt-4 h-8 w-32 bg-surface-200 dark:bg-surface-800 rounded"></div>
        <div className="mt-4 h-3 w-48 bg-surface-200 dark:bg-surface-800 rounded"></div>
      </div>
    );
  }

  if (mode === 'skeleton') {
    return (
      <div className={cn("animate-pulse space-y-4", className)} role="status" aria-label="Loading content">
        <div className="h-4 bg-surface-200 dark:bg-surface-800 rounded w-3/4"></div>
        <div className="h-4 bg-surface-200 dark:bg-surface-800 rounded w-1/2"></div>
        <div className="h-4 bg-surface-200 dark:bg-surface-800 rounded w-5/6"></div>
      </div>
    );
  }

  // Default spinner
  return (
    <div className={cn("flex flex-col items-center justify-center p-8 text-center", className)} role="status" aria-label="Loading">
      <Loader2 className="w-8 h-8 animate-spin text-brand-600 dark:text-brand-500 mb-3" />
      {text && <p className="text-sm font-medium text-surface-500 dark:text-surface-400">{text}</p>}
    </div>
  );
}
