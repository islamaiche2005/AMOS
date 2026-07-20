import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const statusConfig: Record<string, { label: string; classes: string }> = {
    DRAFT: { label: 'مسودة', classes: 'bg-gray-100 text-gray-800 dark:bg-gray-800/50 dark:text-gray-300' },
    PENDING: { label: 'قيد الانتظار', classes: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-500' },
    CONFIRMED: { label: 'مؤكد', classes: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-500' },
    PROCESSING: { label: 'جاري التجهيز', classes: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-500' },
    READY_FOR_SHIPMENT: { label: 'جاهز للشحن', classes: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-500' },
    SHIPPED: { label: 'تم الشحن', classes: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-500' },
    DELIVERED: { label: 'تم التوصيل', classes: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-500' },
    CANCELLED: { label: 'ملغي', classes: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-500' },
    RETURN_REQUESTED: { label: 'طلب إرجاع', classes: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-500' },
    RETURNED: { label: 'مرتجع', classes: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-500' },
  };

  const config = statusConfig[status] || { label: status, classes: 'bg-gray-100 text-gray-800' };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        config.classes,
        className
      )}
    >
      {config.label}
    </span>
  );
}
