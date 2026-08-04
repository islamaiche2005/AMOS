import React, { ReactNode } from 'react';
import { cn } from '../../lib/utils'; // Assuming tailwind-merge util exists, else I should fallback to clsx or template literals

export interface StatCardProps {
  title: string;
  value: string | number;
  icon?: ReactNode;
  trend?: {
    value: number; // e.g., 12.5 for 12.5%
    label: string; // e.g., "منذ الشهر الماضي"
    isPositive: boolean;
  };
  loading?: boolean;
  className?: string;
}

export function StatCard({ title, value, icon, trend, loading, className }: StatCardProps) {
  if (loading) {
    return (
      <div className={cn("overflow-hidden rounded-xl bg-white dark:bg-surface-900 shadow-sm border border-surface-100 dark:border-surface-800 p-5 animate-pulse", className)}>
        <div className="flex items-center justify-between">
          <div className="h-4 w-24 bg-surface-200 dark:bg-surface-800 rounded"></div>
          <div className="h-10 w-10 bg-surface-200 dark:bg-surface-800 rounded-lg"></div>
        </div>
        <div className="mt-4 h-8 w-32 bg-surface-200 dark:bg-surface-800 rounded"></div>
        <div className="mt-4 h-3 w-48 bg-surface-200 dark:bg-surface-800 rounded"></div>
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-xl bg-white dark:bg-surface-900 shadow-sm border border-surface-100 dark:border-surface-800 p-5 hover:shadow-md transition-shadow", className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-surface-500 dark:text-surface-400">
          {title}
        </h3>
        {icon && (
          <div className="p-2 bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 rounded-lg">
            {icon}
          </div>
        )}
      </div>
      
      <div className="mt-4">
        <div className="text-2xl font-bold text-surface-900 dark:text-white">
          {value}
        </div>
      </div>

      {trend && (
        <div className="mt-4 flex items-center gap-2 text-sm">
          <span
            className={cn(
              "font-medium inline-flex items-center gap-1",
              trend.isPositive ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
            )}
            dir="ltr" // Keeping LTR for numbers like +12.5% usually helps rendering, but depends on design
          >
            {trend.isPositive ? '+' : '-'}{Math.abs(trend.value)}%
          </span>
          <span className="text-surface-500 dark:text-surface-400">
            {trend.label}
          </span>
        </div>
      )}
    </div>
  );
}
