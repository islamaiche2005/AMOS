import React from 'react';
import { StatusBadge } from './StatusBadge';
import { OrderResponseDto } from '../../types/orders';
import { Package, User, MapPin, Receipt, Clock, Truck, ShieldCheck, CreditCard, FileText } from 'lucide-react';

interface OrderDetailsPanelProps {
  order: OrderResponseDto;
}

export function OrderDetailsPanel({ order }: OrderDetailsPanelProps) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-surface-900 dark:text-white">
            الطلب #{order.id.slice(-6).toUpperCase()}
          </h2>
          <p className="text-sm text-surface-500 mt-1">
            تم الإنشاء في {new Date(order.createdAt).toLocaleString('ar-DZ')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={order.currentState} className="px-3 py-1 text-sm" />
          <button className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
            تحديث الحالة
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="md:col-span-2 space-y-6">
          {/* Customer & Shipping */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
                <User className="h-5 w-5 text-brand-500" />
                <h3>معلومات العميل</h3>
              </div>
              <div className="space-y-2 text-sm">
                <p className="text-surface-700 dark:text-surface-300"><span className="text-surface-500">الاسم:</span> {order.customerName}</p>
                <p className="text-surface-700 dark:text-surface-300"><span className="text-surface-500">الهاتف:</span> <span dir="ltr">{order.customerPhone}</span></p>
              </div>
            </div>

            <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
                <MapPin className="h-5 w-5 text-brand-500" />
                <h3>عنوان التوصيل</h3>
              </div>
              <div className="space-y-2 text-sm">
                <p className="text-surface-700 dark:text-surface-300"><span className="text-surface-500">الولاية:</span> {order.wilaya}</p>
                <p className="text-surface-700 dark:text-surface-300 line-clamp-2"><span className="text-surface-500">العنوان:</span> {order.shippingAddress}</p>
              </div>
            </div>
          </div>

          {/* Products (Placeholder for now until we have lines in API) */}
          <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
              <Package className="h-5 w-5 text-brand-500" />
              <h3>المنتجات</h3>
            </div>
            <div className="text-center py-6 text-sm text-surface-500 bg-surface-50 rounded border border-dashed border-surface-300 dark:bg-surface-800 dark:border-surface-700">
              [مكان مخصص لقائمة المنتجات في التحديث القادم]
            </div>
          </div>
          
          {/* Financials */}
          <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
              <Receipt className="h-5 w-5 text-brand-500" />
              <h3>الملخص المالي</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-surface-500">المجموع الفرعي:</span>
                <span className="font-medium text-surface-900 dark:text-white">{order.financialSummary.subtotal.toFixed(2)} د.ج</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-500">تكلفة الشحن:</span>
                <span className="font-medium text-surface-900 dark:text-white">{order.financialSummary.shipping.toFixed(2)} د.ج</span>
              </div>
              {order.financialSummary.discount > 0 && (
                <div className="flex justify-between text-green-600 dark:text-green-400">
                  <span>الخصم:</span>
                  <span className="font-medium">-{order.financialSummary.discount.toFixed(2)} د.ج</span>
                </div>
              )}
              <div className="pt-3 border-t border-surface-200 dark:border-surface-700 flex justify-between font-bold text-lg">
                <span className="text-surface-900 dark:text-white">الإجمالي:</span>
                <span className="text-brand-600 dark:text-brand-400">{order.financialSummary.total.toFixed(2)} د.ج</span>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Column */}
        <div className="space-y-6">
          {/* Timeline */}
          <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
            <div className="flex items-center gap-2 mb-6 text-surface-900 dark:text-white font-medium">
              <Clock className="h-5 w-5 text-brand-500" />
              <h3>سجل الحالات</h3>
            </div>
            <div className="flow-root">
              <ul role="list" className="-mb-8">
                {order.timeline.map((event, eventIdx) => (
                  <li key={eventIdx}>
                    <div className="relative pb-8">
                      {eventIdx !== order.timeline.length - 1 ? (
                        <span className="absolute right-4 top-4 -ml-px h-full w-0.5 bg-surface-200 dark:bg-surface-700" aria-hidden="true" />
                      ) : null}
                      <div className="relative flex space-x-3 space-x-reverse">
                        <div>
                          <span className="h-8 w-8 rounded-full bg-surface-100 dark:bg-surface-800 flex items-center justify-center ring-8 ring-white dark:ring-surface-900">
                            <div className="h-2.5 w-2.5 rounded-full bg-brand-500" />
                          </span>
                        </div>
                        <div className="flex min-w-0 flex-1 justify-between space-x-4 space-x-reverse pt-1.5">
                          <div>
                            <p className="text-sm text-surface-900 dark:text-white font-medium">
                              {event.state} <span className="text-surface-500 font-normal">بواسطة {event.actor}</span>
                            </p>
                            {event.reason && (
                              <p className="mt-1 text-xs text-surface-500">{event.reason}</p>
                            )}
                          </div>
                          <div className="whitespace-nowrap text-right text-xs text-surface-500">
                            <time dateTime={event.timestamp}>
                              {new Date(event.timestamp).toLocaleDateString('ar-DZ')}
                            </time>
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Placeholders */}
          <div className="rounded-lg border border-surface-200 bg-surface-50 p-4 dark:border-surface-700 dark:bg-surface-800/50 space-y-4">
            <div className="flex items-center gap-3 text-sm text-surface-500">
              <Truck className="h-4 w-4" />
              <span>معلومات الشحن (قريباً)</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-surface-500">
              <ShieldCheck className="h-4 w-4" />
              <span>المخزون (قريباً)</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-surface-500">
              <CreditCard className="h-4 w-4" />
              <span>المدفوعات (قريباً)</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-surface-500">
              <FileText className="h-4 w-4" />
              <span>الملاحظات الداخلية (قريباً)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
