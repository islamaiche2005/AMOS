'use client';

import React, { useState } from 'react';
import { StatusBadge } from './StatusBadge';
import { OrderResponseDto } from '../../types/orders';
import { Package, User, MapPin, Receipt, CreditCard } from 'lucide-react';
import { ordersApi } from '../../lib/api/orders';
import { useRouter } from 'next/navigation';
import { ALLOWED_UI_STATUSES, ORDER_STATUS_MAP } from '../../lib/orderStatusMapper';
import { shippingApi } from '../../lib/api/shipping';
import { ShipmentResponse, SHIPMENT_STATUSES } from '../../types/shipping';

interface OrderDetailsPanelProps {
  order: OrderResponseDto;
}

export function OrderDetailsPanel({ order }: OrderDetailsPanelProps) {
  const router = useRouter();
  const [isUpdating, setIsUpdating] = useState(false);

  const handleStatusChange = async (newStatus: string) => {
    try {
      setIsUpdating(true);
      await ordersApi.updateOrderStatus(order.id, newStatus);
      router.refresh();
    } catch (error) {
      console.error('Failed to update status', error);
      alert('فشل في تحديث حالة الطلب');
    } finally {
      setIsUpdating(false);
    }
  };

  const [shipment, setShipment] = useState<ShipmentResponse | null>(null);
  const [loadingShipment, setLoadingShipment] = useState(true);

  const fetchShipment = async () => {
    try {
      setLoadingShipment(true);
      const data = await shippingApi.getShipmentForOrder(order.id);
      setShipment(data);
    } catch (err) {
      console.error('Failed to fetch shipment', err);
    } finally {
      setLoadingShipment(false);
    }
  };

  React.useEffect(() => {
    fetchShipment();
  }, [order.id]);

  const handleCreateShipment = async () => {
    try {
      setIsUpdating(true);
      await shippingApi.createShipment(order.id, 'YALIDINE'); // Default to first for MVP or read from order
      await fetchShipment();
    } catch (err) {
      console.error(err);
      alert('Failed to create shipment');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleShipmentStatusChange = async (newStatus: string) => {
    if (!shipment) return;
    try {
      setIsUpdating(true);
      await shippingApi.updateShipmentStatus(shipment.id, newStatus);
      await fetchShipment();
    } catch (err) {
      console.error(err);
      alert('Failed to update shipment status');
    } finally {
      setIsUpdating(false);
    }
  };

  const name = order.address?.customerName || order.customer?.firstName || 'بدون اسم';
  const phone = order.address?.customerPhone || order.customer?.phone || 'غير متوفر';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-surface-900 dark:text-white">
            الطلب #{order.orderNumber}
          </h2>
          <p className="text-sm text-surface-500 mt-1">
            تم الإنشاء في {new Date(order.createdAt).toLocaleString('ar-DZ')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={order.status} className="px-3 py-1 text-sm" />
          <select
            value={order.status}
            onChange={(e) => handleStatusChange(e.target.value)}
            disabled={isUpdating}
            className="block w-40 rounded-md border-0 py-1.5 pl-3 pr-10 text-surface-900 ring-1 ring-inset ring-surface-300 focus:ring-2 focus:ring-brand-600 sm:text-sm sm:leading-6 dark:bg-surface-800 dark:text-white dark:ring-surface-700"
          >
            {ALLOWED_UI_STATUSES.map((statusKey) => (
              <option key={statusKey} value={statusKey}>
                {ORDER_STATUS_MAP[statusKey].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="md:col-span-2 space-y-6">
          {/* Customer & Shipping & Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
                <User className="h-5 w-5 text-brand-500" />
                <h3>معلومات العميل</h3>
              </div>
              <div className="space-y-2 text-sm">
                <p className="text-surface-700 dark:text-surface-300"><span className="text-surface-500">الاسم:</span> {name}</p>
                <p className="text-surface-700 dark:text-surface-300"><span className="text-surface-500">الهاتف:</span> <span dir="ltr">{phone}</span></p>
              </div>
            </div>

            <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
                <MapPin className="h-5 w-5 text-brand-500" />
                <h3>عنوان التوصيل</h3>
              </div>
              <div className="space-y-2 text-sm">
                {/* Fallback to non-relational fields if wilaya relation is not loaded fully */}
                <p className="text-surface-700 dark:text-surface-300"><span className="text-surface-500">الولاية:</span> {order.address?.wilayaId || 'غير محدد'}</p>
                <p className="text-surface-700 dark:text-surface-300 line-clamp-2"><span className="text-surface-500">العنوان:</span> {order.address?.address || 'غير محدد'}</p>
                {order.address?.deliveryInstructions && (
                  <p className="text-surface-700 dark:text-surface-300"><span className="text-surface-500">ملاحظات التوصيل:</span> {order.address.deliveryInstructions}</p>
                )}
              </div>
            </div>
            
            <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm sm:col-span-2">
              <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
                <CreditCard className="h-5 w-5 text-brand-500" />
                <h3>الدفع</h3>
              </div>
              <div className="space-y-2 text-sm">
                <p className="text-surface-700 dark:text-surface-300"><span className="text-surface-500">طريقة الدفع:</span> الدفع عند الاستلام (COD)</p>
                <p className="text-surface-700 dark:text-surface-300"><span className="text-surface-500">حالة الدفع:</span> {order.paymentStatus === 'UNPAID' ? 'غير مدفوع' : order.paymentStatus}</p>
              </div>
            </div>
          </div>

          {/* Products */}
          <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
              <Package className="h-5 w-5 text-brand-500" />
              <h3>المنتجات المطلوبة</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-surface-200 dark:divide-surface-700">
                <thead>
                  <tr>
                    <th scope="col" className="py-3.5 pl-4 pr-3 text-right text-sm font-semibold text-surface-900 dark:text-white">المنتج</th>
                    <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-surface-900 dark:text-white">السعر</th>
                    <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-surface-900 dark:text-white">الكمية</th>
                    <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-surface-900 dark:text-white">المجموع</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200 dark:divide-surface-700">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-surface-900 dark:text-white">
                        {item.productName}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-surface-500">
                        {item.unitPrice} د.ج
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-surface-500">
                        {item.quantity}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm font-medium text-surface-900 dark:text-white">
                        {item.totalPrice} د.ج
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Sidebar Column */}
        <div className="space-y-6">
          {/* Financials */}
          <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
              <Receipt className="h-5 w-5 text-brand-500" />
              <h3>الملخص المالي</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-surface-500">المجموع الفرعي:</span>
                <span className="font-medium text-surface-900 dark:text-white">{Number(order.subtotal).toFixed(2)} د.ج</span>
              </div>
              <div className="flex justify-between">
                <span className="text-surface-500">تكلفة الشحن:</span>
                <span className="font-medium text-surface-900 dark:text-white">{Number(order.shippingCost).toFixed(2)} د.ج</span>
              </div>
              <div className="pt-3 border-t border-surface-200 dark:border-surface-700 flex justify-between font-bold text-lg">
                <span className="text-surface-900 dark:text-white">الإجمالي:</span>
                <span className="text-brand-600 dark:text-brand-400">{Number(order.total).toFixed(2)} د.ج</span>
              </div>
            </div>
          </div>

          {/* Shipment Card */}
          <div className="rounded-lg border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-900 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-surface-900 dark:text-white font-medium">
              <Package className="h-5 w-5 text-brand-500" />
              <h3>الشحن</h3>
            </div>
            
            {loadingShipment ? (
              <div className="text-sm text-surface-500">جاري التحميل...</div>
            ) : shipment ? (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-surface-500">الشركة:</span>
                  <span className="font-medium">{shipment.company}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-surface-500">التتبع:</span>
                  <span className="font-medium">{shipment.trackingNumber}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-surface-500">تكلفة الشحن:</span>
                  <span className="font-medium">{shipment.cost} د.ج</span>
                </div>
                <div className="pt-2">
                  <label className="block text-surface-500 mb-1">حالة الشحنة:</label>
                  <select
                    value={shipment.status}
                    onChange={(e) => handleShipmentStatusChange(e.target.value)}
                    disabled={isUpdating}
                    className="block w-full rounded-md border-0 py-1.5 pl-3 pr-8 text-surface-900 ring-1 ring-inset ring-surface-300 focus:ring-2 focus:ring-brand-600 sm:text-sm sm:leading-6 dark:bg-surface-800 dark:text-white dark:ring-surface-700"
                  >
                    {SHIPMENT_STATUSES.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="text-sm">
                <p className="text-surface-500 mb-3">لا توجد شحنة لهذا الطلب.</p>
                <button
                  onClick={handleCreateShipment}
                  disabled={isUpdating}
                  className="w-full bg-brand-600 text-white px-3 py-2 rounded-md font-medium hover:bg-brand-700 transition"
                >
                  إنشاء شحنة
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
