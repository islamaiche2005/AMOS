'use client';

import React from 'react';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { OrderResponseDto } from '../../types/orders';
import { DataTable, ColumnDef } from '../ui/DataTable';
import { PaginationMeta } from '@amos/shared';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

interface OrdersTableProps {
  orders: OrderResponseDto[];
  meta: PaginationMeta;
}

export function OrdersTable({ orders, meta }: OrdersTableProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', page.toString());
    router.push(`${pathname}?${params.toString()}`);
  };

  const columns: ColumnDef<OrderResponseDto>[] = [
    {
      id: 'orderNumber',
      header: 'رقم الطلب',
      accessorKey: 'orderNumber',
      cell: (order) => (
        <span className="font-medium text-brand-600 dark:text-brand-400">
          #{order.orderNumber}
        </span>
      ),
    },
    {
      id: 'createdAt',
      header: 'تاريخ الإنشاء',
      accessorKey: 'createdAt',
      cell: (order) => new Date(order.createdAt).toLocaleDateString('ar-DZ'),
    },
    {
      id: 'customer',
      header: 'العميل',
      cell: (order) => {
        const name = order.address?.customerName || order.customer?.firstName || 'بدون اسم';
        const phone = order.address?.customerPhone || order.customer?.phone || '';
        return (
          <div>
            <div className="font-medium text-surface-900 dark:text-white">{name}</div>
            <div className="text-surface-500">{phone}</div>
          </div>
        );
      },
    },
    {
      id: 'total',
      header: 'المجموع',
      cell: (order) => `${order.total} د.ج`,
    },
    {
      id: 'status',
      header: 'حالة الطلب',
      cell: (order) => <StatusBadge status={order.status} />,
    },
    {
      id: 'payment',
      header: 'الدفع',
      cell: () => (
        <span className="inline-flex items-center rounded-full bg-surface-100 px-2.5 py-0.5 text-xs font-medium text-surface-800 dark:bg-surface-800 dark:text-surface-300">
          الدفع عند الاستلام
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'الإجراءات',
      align: 'left',
      cell: (order) => (
        <Link
          href={`/dashboard/orders/${order.id}`}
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
      serverPagination={true}
      page={meta.page}
      totalPages={meta.totalPages}
      onPageChange={handlePageChange}
    />
  );
}
