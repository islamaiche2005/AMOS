export const ORDER_STATUS_MAP: Record<string, { label: string; classes: string }> = {
  PENDING: { label: 'قيد الانتظار', classes: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-500' },
  CONFIRMED: { label: 'مؤكد', classes: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-500' },
  PROCESSING: { label: 'جاري التجهيز', classes: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-500' },
  SHIPPED: { label: 'تم الشحن', classes: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-500' },
  DELIVERED: { label: 'تم التوصيل', classes: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-500' },
  CANCELLED: { label: 'ملغي', classes: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-500' },
  RETURNED: { label: 'مرتجع', classes: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-500' },
};

export const ALLOWED_UI_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
];

export function getOrderStatusConfig(status: string) {
  // If a backend status is not in the allowed list, map it to a generic or safely hidden label
  if (!ALLOWED_UI_STATUSES.includes(status)) {
    // We map internal statuses safely. But per requirements, backend-only statuses should never be displayed.
    // So we fallback to a safe default if somehow one leaks.
    return { label: 'غير معروف', classes: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200' };
  }
  return ORDER_STATUS_MAP[status];
}
