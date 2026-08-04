import React from 'react';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { OrderResponseDto } from '../../types/orders';
import { DataTable, ColumnDef } from '../ui/DataTable';

interface OrdersTableProps {
  orders: OrderResponseDto[];
}

export function OrdersTable({ orders }: OrdersTableProps) {
  const columns: ColumnDef<OrderResponseDto>[] = [
    {
      id: 'id',
      header: 'رقم الطلب',
      accessorKey: 'id',
      sortable: true,
      cell: (order) => (
        <span className="font-medium text-brand-600 dark:text-brand-400">
          #{order.id.slice(-6).toUpperCase()}
        </span>
      ),
    },
    {
      id: 'createdAt',
      header: 'تاريخ الإنشاء',
      accessorKey: 'createdAt',
      sortable: true,
      cell: (order) => new Date(order.createdAt).toLocaleDateString('ar-DZ'),
    },
    {
      id: 'customer',
      header: 'العميل',
      cell: (order) => (
        <div>
          <div className="font-medium text-surface-900 dark:text-white">{order.customerName}</div>
          <div className="text-surface-500">{order.customerPhone}</div>
        </div>
      ),
    },
    {
      id: 'wilaya',
      header: 'الولاية',
      accessorKey: 'wilaya',
      sortable: true,
    },
    {
      id: 'currentState',
      header: 'حالة الطلب',
      cell: (order) => <StatusBadge status={order.currentState} />,
    },
    {
      id: 'payment',
      header: 'حالة الدفع',
      cell: () => (
        <span className="inline-flex items-center rounded-full bg-surface-100 px-2.5 py-0.5 text-xs font-medium text-surface-800 dark:bg-surface-800 dark:text-surface-300">
          غير مدفوع
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'الإجراءات',
      align: 'left',
      cell: (order) => (
        <Link
          href={`/orders/${order.id}`}
          className="inline-flex items-center gap-1 text-brand-600 hover:text-brand-900 dark:text-brand-400 dark:hover:text-brand-300"
        >
          <Eye className="h-4 w-4" />
          <span>عرض</span>
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      data={orders}
      columns={columns}
      rowKey="id"
      selectable={true}
      stickyHeader={true}
      stickyFirstColumn={true}
      onSelectChange={(ids) => console.log('Selected:', ids)}
      bulkActions={[
        { label: 'طباعة التسميات', action: 'PRINT_LABELS' },
        { label: 'تغيير الحالة', action: 'CHANGE_STATUS' }
      ]}
    />
  );
}
