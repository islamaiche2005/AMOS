import React from 'react';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { OrderResponseDto } from '../../types/orders';

interface OrdersTableProps {
  orders: OrderResponseDto[];
}

export function OrdersTable({ orders }: OrdersTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-surface-200 bg-white shadow-sm dark:border-surface-700 dark:bg-surface-900">
      <table className="min-w-full divide-y divide-surface-200 dark:divide-surface-700">
        <thead className="bg-surface-50 dark:bg-surface-800">
          <tr>
            <th scope="col" className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500 dark:text-surface-400">
              رقم الطلب
            </th>
            <th scope="col" className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500 dark:text-surface-400">
              تاريخ الإنشاء
            </th>
            <th scope="col" className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500 dark:text-surface-400">
              العميل
            </th>
            <th scope="col" className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500 dark:text-surface-400">
              الولاية
            </th>
            <th scope="col" className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500 dark:text-surface-400">
              حالة الطلب
            </th>
            <th scope="col" className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500 dark:text-surface-400">
              حالة الدفع
            </th>
            <th scope="col" className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500 dark:text-surface-400">
              الإجراءات
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-200 bg-white dark:divide-surface-700 dark:bg-surface-900">
          {orders.map((order) => (
            <tr key={order.id} className="hover:bg-surface-50 dark:hover:bg-surface-800/50">
              <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-brand-600 dark:text-brand-400">
                #{order.id.slice(-6).toUpperCase()}
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-surface-500 dark:text-surface-400">
                {new Date(order.createdAt).toLocaleDateString('ar-DZ')}
              </td>
              <td className="whitespace-nowrap px-6 py-4">
                <div className="text-sm font-medium text-surface-900 dark:text-white">{order.customerName}</div>
                <div className="text-sm text-surface-500">{order.customerPhone}</div>
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-surface-900 dark:text-surface-200">
                {order.wilaya}
              </td>
              <td className="whitespace-nowrap px-6 py-4">
                <StatusBadge status={order.currentState} />
              </td>
              <td className="whitespace-nowrap px-6 py-4">
                {/* Placeholder for Payment Status */}
                <span className="inline-flex items-center rounded-full bg-surface-100 px-2.5 py-0.5 text-xs font-medium text-surface-800 dark:bg-surface-800 dark:text-surface-300">
                  غير مدفوع
                </span>
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-sm font-medium">
                <Link
                  href={`/orders/${order.id}`}
                  className="inline-flex items-center gap-1 text-brand-600 hover:text-brand-900 dark:text-brand-400 dark:hover:text-brand-300"
                >
                  <Eye className="h-4 w-4" />
                  <span>عرض</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
