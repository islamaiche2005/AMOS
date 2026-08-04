import React, { ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '../../lib/utils';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  illustration?: ReactNode;
  primaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  illustration,
  primaryAction,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-xl border border-dashed border-surface-200 dark:border-surface-800 bg-surface-50/50 dark:bg-surface-900/50", className)} role="status" aria-label={title}>
      {illustration ? (
        <div className="mb-6">{illustration}</div>
      ) : (
        <div className="mb-4 rounded-full bg-surface-100 dark:bg-surface-800 p-4">
          {icon ? icon : <Inbox className="h-8 w-8 text-surface-400 dark:text-surface-500" aria-hidden="true" />}
        </div>
      )}
      
      <h3 className="text-lg font-semibold text-surface-900 dark:text-white">{title}</h3>
      
      {description && (
        <p className="mt-2 text-sm text-surface-500 dark:text-surface-400 max-w-sm mx-auto">
          {description}
        </p>
      )}

      {(primaryAction || secondaryAction) && (
        <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
          {secondaryAction && (
            secondaryAction.href ? (
              <Link href={secondaryAction.href} className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-surface-700 bg-white border border-surface-300 rounded-lg hover:bg-surface-50 dark:bg-surface-800 dark:text-surface-200 dark:border-surface-700 dark:hover:bg-surface-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                {secondaryAction.label}
              </Link>
            ) : (
              <button type="button" onClick={secondaryAction.onClick} className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-surface-700 bg-white border border-surface-300 rounded-lg hover:bg-surface-50 dark:bg-surface-800 dark:text-surface-200 dark:border-surface-700 dark:hover:bg-surface-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                {secondaryAction.label}
              </button>
            )
          )}
          {primaryAction && (
            primaryAction.href ? (
              <Link href={primaryAction.href} className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-brand-600 rounded-lg hover:bg-brand-500 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-surface-900">
                {primaryAction.label}
              </Link>
            ) : (
              <button type="button" onClick={primaryAction.onClick} className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-brand-600 rounded-lg hover:bg-brand-500 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-surface-900">
                {primaryAction.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
