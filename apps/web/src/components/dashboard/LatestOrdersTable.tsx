'use client';

import React from 'react';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';

interface LatestOrder {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  createdAt: string;
  customerName: string;
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  PENDING: { label: 'معلق', className: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300' },
  PENDING_CONFIRMATION: { label: 'بانتظار التأكيد', className: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300' },
  CONFIRMED: { label: 'مؤكد', className: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' },
  PROCESSING: { label: 'قيد التحضير', className: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300' },
  SHIPPED: { label: 'تم الشحن', className: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300' },
  IN_TRANSIT: { label: 'في الطريق', className: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300' },
  DELIVERED: { label: 'تم التوصيل', className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' },
  COMPLETED: { label: 'مكتمل', className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' },
  RETURNED: { label: 'مرتجع', className: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' },
  CANCELLED: { label: 'ملغى', className: 'bg-surface-100 text-surface-800 dark:bg-surface-800 dark:text-surface-300' },
};

const columns: ColumnDef<LatestOrder>[] = [
  {
    id: 'orderNumber',
    header: 'رقم الطلب',
    cell: (row) => (
      <span className="font-medium text-brand-600 dark:text-brand-400">{row.orderNumber}</span>
    ),
  },
  {
    id: 'customerName',
    header: 'العميل',
    cell: (row) => <span>{row.customerName}</span>,
  },
  {
    id: 'status',
    header: 'الحالة',
    cell: (row) => {
      const s = STATUS_LABELS[row.status] || { label: row.status, className: 'bg-surface-100 text-surface-800' };
      return (
        <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${s.className}`}>
          {s.label}
        </span>
      );
    },
  },
  {
    id: 'total',
    header: 'المبلغ',
    align: 'right' as const,
    cell: (row) => <span className="font-medium">{row.total.toLocaleString('fr-DZ')} د.ج</span>,
  },
  {
    id: 'createdAt',
    header: 'التاريخ',
    cell: (row) => (
      <span className="text-surface-500">
        {new Date(row.createdAt).toLocaleDateString('ar-DZ', { month: 'short', day: 'numeric' })}
      </span>
    ),
  },
];

export default function LatestOrdersTable({ orders }: { orders: LatestOrder[] }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white dark:bg-surface-900 shadow-sm border border-surface-100 dark:border-surface-800">
      <div className="p-5 border-b border-surface-100 dark:border-surface-800">
        <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50">آخر الطلبات</h3>
      </div>
      <DataTable<LatestOrder>
        columns={columns}
        data={orders}
        rowKey="id"
      />
    </div>
  );
}
