'use client';

import { useEffect, useMemo, useState } from 'react';
import { Filter, ShoppingBag } from 'lucide-react';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { useStoreContext } from '@/components/layout/StoreContext';
import { ordersApi } from '@/lib/api/orders';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import { OrderResponseDto } from '@/types/orders';
import {
  OperationalErrorState,
  OperationsHeader,
  OperationsPage,
  PermissionDeniedState,
  ScopeChip,
  StatusPill,
  StoreRequiredState,
} from './OperationsPrimitives';

const currencyFormatter = new Intl.NumberFormat('ar-DZ', { style: 'currency', currency: 'DZD', maximumFractionDigits: 0 });

export function OrdersOperations() {
  const { selectedStore, selectedStoreId, isLoading: isStoreLoading, isPermissionDenied, error: storeError, retry: retryStores } = useStoreContext();
  const [orders, setOrders] = useState<OrderResponseDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setPage(1);
  }, [selectedStoreId, status]);

  useEffect(() => {
    setOrders([]);
    setTotalPages(1);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) {
      setOrders([]);
      return;
    }
    let active = true;
    setIsLoading(true);
    setError(null);
    ordersApi.getStoreOrders(selectedStoreId, { page, limit: 20, status: status || undefined })
      .then((response) => {
        if (!active) return;
        setOrders(response.items ?? []);
        setTotalPages(Math.max(response.meta?.totalPages ?? 1, 1));
      })
      .catch((requestError: unknown) => {
        if (active) setError(toSafeApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [page, refreshKey, selectedStoreId, status]);

  const columns = useMemo<ColumnDef<OrderResponseDto>[]>(() => [
    {
      id: 'orderNumber',
      header: 'الطلب',
      cell: (order) => <span className="font-data font-black text-brand-300">#{order.orderNumber}</span>,
      minWidth: '130px',
    },
    {
      id: 'customer',
      header: 'العميل',
      cell: (order) => <span className="font-semibold text-surface-100">{order.address?.customerName || [order.customer?.firstName, order.customer?.lastName].filter(Boolean).join(' ') || '—'}</span>,
      minWidth: '150px',
    },
    {
      id: 'phone',
      header: 'الهاتف',
      cell: (order) => <span dir="ltr" className="font-data inline-block text-surface-300">{order.address?.customerPhone || order.customer?.phonePrimary || '—'}</span>,
      minWidth: '140px',
    },
    {
      id: 'wilaya',
      header: 'الولاية',
      cell: (order) => order.address?.wilaya?.nameAr || order.address?.wilaya?.nameFr || order.address?.wilayaId || '—',
      minWidth: '120px',
    },
    {
      id: 'total',
      header: 'الإجمالي',
      cell: (order) => <span className="font-data whitespace-nowrap font-bold text-white">{order.currency === 'DZD' ? currencyFormatter.format(Number(order.total)) : `${Number(order.total).toLocaleString('ar-DZ')} ${order.currency}`}</span>,
      minWidth: '120px',
    },
    { id: 'status', header: 'حالة الطلب', cell: (order) => <StatusPill status={order.status} />, minWidth: '130px' },
    { id: 'confirmation', header: 'التأكيد', cell: (order) => <StatusPill status={order.confirmation?.status} />, minWidth: '130px' },
    { id: 'fulfillment', header: 'التجهيز', cell: (order) => <StatusPill status={order.fulfillment?.status} />, minWidth: '130px' },
    {
      id: 'createdAt',
      header: 'تاريخ الإنشاء',
      cell: (order) => <span className="whitespace-nowrap text-surface-500">{new Date(order.createdAt).toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short' })}</span>,
      minWidth: '150px',
    },
  ], []);

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="ORDER LEDGER"
        title="الطلبات"
        description="قائمة تشغيلية محدودة ومفلترة بالخادم، مع حالات الطلب والتأكيد والتجهيز دون تحميل كامل البيانات."
        actions={selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : undefined}
      />

      {isStoreLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" /> : isPermissionDenied ? <PermissionDeniedState /> : storeError ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} /> : !selectedStoreId ? <StoreRequiredState /> : (
        <>
          <div className="amos-panel flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-surface-400"><Filter className="h-4 w-4 text-brand-400" /> تصفية الخادم</div>
            <label className="flex items-center gap-2">
              <span className="text-xs text-surface-500">حالة الطلب</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)} className="amos-field min-w-44">
                <option value="">كل الحالات</option>
                <option value="PENDING">قيد الانتظار</option>
                <option value="CONFIRMED">مؤكد</option>
                <option value="PROCESSING">قيد المعالجة</option>
                <option value="SHIPPED">تم الشحن</option>
                <option value="DELIVERED">تم التسليم</option>
                <option value="CANCELLED">ملغى</option>
                <option value="RETURNED">مرتجع</option>
              </select>
            </label>
          </div>

          {error && orders.length === 0 ? <OperationalErrorState error={error} onRetry={() => setRefreshKey((current) => current + 1)} /> : (
            <DataTable
              data={orders}
              columns={columns}
              rowKey="id"
              isLoading={isLoading}
              serverPagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              emptyState={<EmptyState title="لا توجد طلبات" description="لا توجد طلبات مطابقة للمتجر والحالة المحددين." icon={<ShoppingBag className="h-7 w-7 text-surface-500" />} />}
              className="rounded-none shadow-none"
            />
          )}
        </>
      )}
    </OperationsPage>
  );
}
