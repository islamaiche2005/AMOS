'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, Truck } from 'lucide-react';
import { LoadingState } from '@/components/ui/LoadingState';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { useStoreContext } from '@/components/layout/StoreContext';
import { shipmentOperationsApi } from '@/lib/api/operations';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import { ShipmentOperationsItem } from '@/types/operations';
import {
  OperationsHeader,
  OperationsPage,
  OperationalErrorState,
  PermissionDeniedState,
  ScopeChip,
  StatusPill,
  StoreRequiredState,
} from './OperationsPrimitives';

export function ShippingOperations() {
  const {
    selectedStore,
    selectedStoreId,
    isLoading: isStoreLoading,
    isPermissionDenied,
    error: storeError,
    retry: retryStores,
  } = useStoreContext();
  const [items, setItems] = useState<ShipmentOperationsItem[]>([]);
  const [loadedStoreId, setLoadedStoreId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [provider, setProvider] = useState('');
  const [orderDraft, setOrderDraft] = useState('');
  const [trackingDraft, setTrackingDraft] = useState('');
  const [orderReference, setOrderReference] = useState('');
  const [tracking, setTracking] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => setPage(1), [orderReference, provider, selectedStoreId, status, tracking]);

  useEffect(() => {
    setItems([]);
    setLoadedStoreId(null);
    setTotalPages(1);
    setError(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) {
      setItems([]);
      return;
    }
    let active = true;
    setIsLoading(true);
    setError(null);
    shipmentOperationsApi.list(selectedStoreId, {
      page,
      limit: 20,
      status: status || undefined,
      provider: provider.trim() || undefined,
      orderReference: orderReference || undefined,
      tracking: tracking || undefined,
    })
      .then((response) => {
        if (!active) return;
        setItems(response.items ?? []);
        setLoadedStoreId(selectedStoreId);
        setTotalPages(Math.max(response.meta?.totalPages ?? 1, 1));
      })
      .catch((requestError: unknown) => {
        if (active) setError(toSafeApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [orderReference, page, provider, refreshKey, selectedStoreId, status, tracking]);

  const scopedItems = loadedStoreId === selectedStoreId ? items : [];

  const columns = useMemo<ColumnDef<ShipmentOperationsItem>[]>(() => [
    {
      id: 'order',
      header: 'الطلب',
      cell: (shipment) => <span className="font-data font-black text-brand-300">#{shipment.order.reference}</span>,
      minWidth: '130px',
    },
    {
      id: 'state',
      header: 'حالة الشحنة',
      cell: (shipment) => <StatusPill status={shipment.state} />,
      minWidth: '140px',
    },
    {
      id: 'fulfillment',
      header: 'جاهزية التجهيز',
      cell: (shipment) => <StatusPill status={shipment.fulfillment.state} />,
      minWidth: '140px',
    },
    {
      id: 'provider',
      header: 'المزود',
      cell: (shipment) => shipment.provider?.name || shipment.provider?.code || '—',
      minWidth: '120px',
    },
    {
      id: 'tracking',
      header: 'رقم التتبع',
      cell: (shipment) => <span dir="ltr" className="font-data inline-block">{shipment.trackingNumber || '—'}</span>,
      minWidth: '150px',
    },
    {
      id: 'providerReference',
      header: 'مرجع المزود',
      cell: (shipment) => <span dir="ltr" className="font-data inline-block">{shipment.providerShipmentId || '—'}</span>,
      minWidth: '170px',
    },
    {
      id: 'warehouse',
      header: 'المستودع',
      cell: (shipment) => (
        <div>
          <p className="font-semibold text-white">{shipment.warehouse.name}</p>
          <p className="font-data mt-1 text-[10px] text-surface-600">{shipment.warehouse.code}</p>
        </div>
      ),
      minWidth: '140px',
    },
    {
      id: 'updatedAt',
      header: 'آخر تحديث',
      cell: (shipment) => (
        <span className="whitespace-nowrap text-surface-500">
          {new Date(shipment.updatedAt).toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short' })}
        </span>
      ),
      minWidth: '150px',
    },
  ], []);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setOrderReference(orderDraft.trim());
    setTracking(trackingDraft.trim());
  };

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="SHIPMENT CONTROL"
        title="عمليات الشحن"
        description="قائمة شحنات حقيقية ومحدودة الصفحات ضمن المتجر المحدد، دون اتصال مباشر بأي شركة توصيل."
        actions={selectedStore ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard/shipping/courier-accounts" className="amos-button-secondary">
              حسابات التوصيل
            </Link>
            <ScopeChip>{selectedStore.name}</ScopeChip>
          </div>
        ) : undefined}
      />

      {isStoreLoading ? (
        <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" />
      ) : isPermissionDenied ? (
        <PermissionDeniedState />
      ) : storeError ? (
        <OperationalErrorState
          error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }}
          onRetry={retryStores}
        />
      ) : !selectedStoreId ? (
        <StoreRequiredState />
      ) : (
        <>
          <div className="amos-panel flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between">
            <form onSubmit={submitSearch} className="flex flex-1 flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute end-3 top-3 h-4 w-4 text-surface-600" />
                <input
                  value={orderDraft}
                  onChange={(event) => setOrderDraft(event.target.value)}
                  maxLength={100}
                  placeholder="مرجع الطلب"
                  className="amos-field w-full pe-10"
                />
              </div>
              <input
                value={trackingDraft}
                onChange={(event) => setTrackingDraft(event.target.value)}
                maxLength={100}
                placeholder="رقم التتبع"
                className="amos-field flex-1"
              />
              <button type="submit" className="h-10 border border-brand-500 bg-brand-500/10 px-4 text-xs font-black text-brand-200 transition hover:bg-brand-500/20">
                بحث
              </button>
            </form>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={provider}
                onChange={(event) => setProvider(event.target.value)}
                maxLength={100}
                placeholder="رمز المزود"
                className="amos-field min-w-36"
              />
              <select value={status} onChange={(event) => setStatus(event.target.value)} className="amos-field min-w-48">
                <option value="">كل حالات الشحن</option>
                <option value="WAITING_PICKUP">بانتظار الاستلام</option>
                <option value="PICKED_UP">تم الاستلام</option>
                <option value="IN_TRANSIT">في الطريق</option>
                <option value="OUT_FOR_DELIVERY">قيد التسليم</option>
                <option value="DELIVERED">تم التسليم</option>
                <option value="DELIVERY_FAILED">فشل التسليم</option>
                <option value="RETURNING">قيد الإرجاع</option>
                <option value="RETURNED">مرتجع</option>
                <option value="CANCELLED">ملغى</option>
              </select>
            </div>
          </div>

          {error && scopedItems.length === 0 ? (
            <OperationalErrorState error={error} onRetry={() => setRefreshKey((current) => current + 1)} />
          ) : (
            <DataTable
              data={scopedItems}
              columns={columns}
              rowKey="id"
              isLoading={isLoading}
              serverPagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              emptyState={(
                <EmptyState
                  title="لا توجد شحنات"
                  description="لا توجد شحنات مطابقة للمتجر والفلاتر المحددة."
                  icon={<Truck className="h-7 w-7 text-surface-500" />}
                />
              )}
              className="rounded-none shadow-none"
            />
          )}
        </>
      )}
    </OperationsPage>
  );
}
