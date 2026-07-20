import React from 'react';
import { Loader2, AlertCircle, Inbox } from 'lucide-react';

export function LoadingState() {
  return (
    <div className="flex h-64 flex-col items-center justify-center text-surface-500">
      <Loader2 className="h-8 w-8 animate-spin text-brand-600 mb-4" />
      <p className="text-sm font-medium">جاري تحميل البيانات...</p>
    </div>
  );
}

export function ErrorState({ message = 'حدث خطأ أثناء تحميل البيانات.' }: { message?: string }) {
  return (
    <div className="flex h-64 flex-col items-center justify-center text-red-500 dark:text-red-400">
      <AlertCircle className="h-10 w-10 mb-4 opacity-80" />
      <h3 className="text-lg font-medium mb-1">عذراً</h3>
      <p className="text-sm text-surface-500 dark:text-surface-400">{message}</p>
    </div>
  );
}

export function EmptyState({ title = 'لا توجد طلبات', description = 'لم يتم العثور على أي طلبات تطابق معايير البحث.' }) {
  return (
    <div className="flex h-64 flex-col items-center justify-center text-surface-500 text-center">
      <div className="mb-4 rounded-full bg-surface-100 p-3 dark:bg-surface-800">
        <Inbox className="h-8 w-8 text-surface-400" />
      </div>
      <h3 className="text-sm font-semibold text-surface-900 dark:text-white">{title}</h3>
      <p className="mt-1 text-sm text-surface-500">{description}</p>
    </div>
  );
}
