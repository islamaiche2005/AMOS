import React, { ReactNode } from 'react';
import Link from 'next/link';

export interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: { label: string; href?: string }[];
  actions?: ReactNode;
  children?: ReactNode; // Alternative for actions or additional content below
}

export function PageHeader({ title, description, breadcrumbs, actions, children }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 pb-6 border-b border-surface-200 dark:border-surface-800">
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb">
          <ol role="list" className="flex items-center space-x-2 space-x-reverse text-sm text-surface-500 dark:text-surface-400">
            {breadcrumbs.map((crumb, index) => (
              <li key={crumb.label} className="flex items-center">
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-brand-600 dark:hover:text-brand-400 transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-surface-900 dark:text-surface-100 font-medium" aria-current="page">
                    {crumb.label}
                  </span>
                )}
                {index < breadcrumbs.length - 1 && (
                  <svg className="h-5 w-5 flex-shrink-0 text-surface-300 mx-2 rotate-180" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                  </svg>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}

      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold leading-7 text-surface-900 dark:text-white sm:truncate sm:text-3xl sm:tracking-tight">
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">
              {description}
            </p>
          )}
        </div>
        
        {actions && (
          <div className="flex shrink-0 items-center gap-3">
            {actions}
          </div>
        )}
      </div>

      {children && (
        <div className="mt-2">
          {children}
        </div>
      )}
    </div>
  );
}
