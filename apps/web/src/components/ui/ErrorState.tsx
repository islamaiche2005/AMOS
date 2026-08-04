'use client'; // Required for retry callback button event handlers

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  description?: string; // fallback alias for message
  errorCode?: string;
  technicalDetails?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = 'حدث خطأ غير متوقع',
  message,
  description,
  errorCode,
  technicalDetails,
  onRetry,
  className,
}: ErrorStateProps) {
  const displayMessage = description || message || 'حدث خطأ أثناء معالجة طلبك. يرجى المحاولة مرة أخرى.';
  const isDev = process.env.NODE_ENV === 'development';

  return (
    <div className={cn("flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-900/10", className)} role="alert">
      <div className="mb-4 rounded-full bg-red-100 dark:bg-red-900/30 p-4">
        <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-500" aria-hidden="true" />
      </div>
      
      <h3 className="text-lg font-semibold text-red-900 dark:text-red-200">{title}</h3>
      
      <p className="mt-2 text-sm text-red-700 dark:text-red-300/80 max-w-sm mx-auto">
        {displayMessage}
      </p>

      {errorCode && (
        <p className="mt-1 text-xs font-mono text-red-600/70 dark:text-red-400/70">
          Code: {errorCode}
        </p>
      )}

      {onRetry && (
        <div className="mt-6">
          <button
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-surface-900"
          >
            <RefreshCw className="w-4 h-4" />
            إعادة المحاولة
          </button>
        </div>
      )}

      {isDev && technicalDetails && (
        <div className="mt-8 w-full max-w-2xl text-left bg-surface-900 dark:bg-black rounded-lg p-4 overflow-auto">
          <p className="text-xs text-surface-400 mb-2 font-semibold tracking-wider uppercase">Technical Details (Dev Only):</p>
          <pre className="text-xs text-red-400 font-mono whitespace-pre-wrap break-all">
            {technicalDetails}
          </pre>
        </div>
      )}
    </div>
  );
}
