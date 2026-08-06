'use client';

import React from 'react';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';

interface WilayaRow {
  wilaya: string;
  orders: number;
  deliveryRate: number;
}

const columns: ColumnDef<WilayaRow>[] = [
  {
    id: 'wilaya',
    header: 'الولاية',
    cell: (row) => <span className="font-medium">{row.wilaya}</span>,
  },
  {
    id: 'orders',
    header: 'الطلبات',
    align: 'right' as const,
    cell: (row) => <span>{row.orders}</span>,
  },
  {
    id: 'deliveryRate',
    header: 'نسبة التوصيل',
    align: 'right' as const,
    cell: (row) => (
      <div className="flex items-center justify-end gap-2">
        <div className="w-16 h-1.5 bg-surface-100 dark:bg-surface-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-accent-500 rounded-full transition-all"
            style={{ width: `${Math.min(row.deliveryRate, 100)}%` }}
          />
        </div>
        <span className="text-sm font-medium min-w-[3ch] text-right">{row.deliveryRate}%</span>
      </div>
    ),
  },
];

export default function TopWilayasTable({ wilayas }: { wilayas: WilayaRow[] }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white dark:bg-surface-900 shadow-sm border border-surface-100 dark:border-surface-800">
      <div className="p-5 border-b border-surface-100 dark:border-surface-800">
        <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50">أفضل الولايات</h3>
      </div>
      <DataTable<WilayaRow>
        columns={columns}
        data={wilayas}
        rowKey={(item) => item.wilaya}
      />
    </div>
  );
}
