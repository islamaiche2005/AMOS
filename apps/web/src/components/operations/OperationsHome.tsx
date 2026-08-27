'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Boxes, CheckCheck, Clock3, PackageCheck, ShoppingBag, Truck } from 'lucide-react';
import { DashboardApi, StoreOperationalOverview } from '@/lib/api/dashboard';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import { LoadingState } from '@/components/ui/LoadingState';
import { EmptyState } from '@/components/ui/EmptyState';
import { useStoreContext } from '@/components/layout/StoreContext';
import {
  MetricTile,
  OperationalErrorState,
  OperationsHeader,
  OperationsPage,
  PermissionDeniedState,
  RetryButton,
  ScopeChip,
  StatusPill,
} from './OperationsPrimitives';
import { MerchantOnboarding, MerchantZeroStoreState } from './MerchantOnboarding';

const numberFormatter = new Intl.NumberFormat('ar-DZ');
const dzd = new Intl.NumberFormat('ar-DZ', { style: 'currency', currency: 'DZD', maximumFractionDigits: 0 });

export function OperationsHome() {
  const { selectedStore, selectedStoreId, isLoading: isStoreLoading, isPermissionDenied, error: storeError, retry: retryStores } = useStoreContext();
  const [loadedData, setData] = useState<StoreOperationalOverview | null>(null);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const data = loadedData?.scope.storeId === selectedStoreId ? loadedData : null;

  const load = useCallback(() => setRefreshKey((current) => current + 1), []);

  useEffect(() => {
    setData(null);
    setError(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) {
      setData(null);
      setIsLoading(false);
      return;
    }
    let active = true;
    setIsLoading(true);
    setError(null);
    DashboardApi.getStoreOperationalOverview(selectedStoreId)
      .then((overview) => { if (active) setData(overview); })
      .catch((requestError: unknown) => { if (active) setError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [refreshKey, selectedStoreId]);

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="AMOS COMMAND"
        title="لوحة التشغيل"
        description="مؤشرات تشغيلية قانونية ومباشرة ضمن المتجر المحدد فقط."
        actions={selectedStore ? <><ScopeChip>{selectedStore.name}</ScopeChip><RetryButton onClick={load} /></> : undefined}
      />

      {isStoreLoading ? (
        <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" />
      ) : isPermissionDenied ? (
        <PermissionDeniedState />
      ) : storeError ? (
        <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} />
      ) : !selectedStoreId ? (
        <MerchantZeroStoreState />
      ) : isLoading && !data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <LoadingState key={index} mode="card" className="rounded-none" />)}</div>
      ) : error && !data ? (
        <OperationalErrorState error={error} onRetry={load} />
      ) : data ? (
        <>
          <MerchantOnboarding storeId={selectedStoreId} storeName={selectedStore?.name ?? 'المتجر المحدد'} totalOrders={data.metrics.totalOrders} />
          <section aria-label="مؤشرات التشغيل" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <MetricTile label="إجمالي الطلبات" value={numberFormatter.format(data.metrics.totalOrders)} detail="طلبات المتجر المحدد" icon={<ShoppingBag className="h-4 w-4" />} />
            <MetricTile label="طلبات اليوم" value={numberFormatter.format(data.metrics.ordersToday)} detail="منذ بداية اليوم المحلي" icon={<ShoppingBag className="h-4 w-4" />} />
            <MetricTile label="بانتظار التأكيد" value={numberFormatter.format(data.metrics.awaitingConfirmation)} detail="لا سجل تأكيد أو PENDING/ATTEMPTING" icon={<Clock3 className="h-4 w-4" />} tone="attention" />
            <MetricTile label="مؤكدة" value={numberFormatter.format(data.metrics.confirmed)} detail="ConfirmationStatus.CONFIRMED" icon={<CheckCheck className="h-4 w-4" />} tone="success" />
            <MetricTile label="تجهيز قيد العمل" value={numberFormatter.format(data.metrics.fulfillmentPending)} detail="طلبات مؤكدة لم تصل إلى READY" icon={<PackageCheck className="h-4 w-4" />} />
            <MetricTile label="جاهز للشحن" value={numberFormatter.format(data.metrics.fulfillmentReady)} detail="FulfillmentStatus.READY" icon={<Truck className="h-4 w-4" />} tone="success" />
            <MetricTile label="شحنات منشأة" value={numberFormatter.format(data.metrics.shipmentsCreated)} detail="سجلات شحن المتجر" icon={<Truck className="h-4 w-4" />} />
            <MetricTile label="تم التسليم" value={numberFormatter.format(data.metrics.delivered)} detail="Shipment.canonicalStatus = DELIVERED" icon={<CheckCheck className="h-4 w-4" />} tone="success" />
            <MetricTile label="بنود بها نقص" value={numberFormatter.format(data.metrics.shortageItems)} detail="FulfillmentItem.shortageQuantity > 0" icon={<AlertTriangle className="h-4 w-4" />} tone={data.metrics.shortageItems > 0 ? 'attention' : 'success'} />
          </section>

          <section className="amos-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-surface-800 px-4 py-3">
              <div><h2 className="text-sm font-black text-white">أحدث الطلبات</h2><p className="mt-1 text-[11px] text-surface-500">آخر عشرة طلبات ضمن المتجر المحدد</p></div>
              <Boxes className="h-4 w-4 text-brand-400" />
            </div>
            {data.latestOrders.length === 0 ? (
              <EmptyState title="لا توجد طلبات" description="لم يسجل المتجر المحدد أي طلبات بعد." className="m-4 min-h-48" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-right text-xs">
                  <thead className="border-b border-surface-800 bg-surface-950/60 text-surface-500"><tr><th className="px-4 py-3">الطلب</th><th className="px-4 py-3">العميل</th><th className="px-4 py-3">الطلب</th><th className="px-4 py-3">التأكيد</th><th className="px-4 py-3">التجهيز</th><th className="px-4 py-3">الإجمالي</th><th className="px-4 py-3">الوقت</th></tr></thead>
                  <tbody className="divide-y divide-surface-800">
                    {data.latestOrders.map((order) => (
                      <tr key={order.id} className="text-surface-300 transition hover:bg-surface-800/40">
                        <td className="font-data px-4 py-3 font-bold text-brand-300">#{order.reference}</td>
                        <td className="px-4 py-3">{order.customerName || '—'}</td>
                        <td className="px-4 py-3"><StatusPill status={order.commerceState} /></td>
                        <td className="px-4 py-3"><StatusPill status={order.confirmationState} /></td>
                        <td className="px-4 py-3"><StatusPill status={order.fulfillmentState} /></td>
                        <td className="font-data px-4 py-3">{order.currency === 'DZD' ? dzd.format(order.total) : `${order.total.toLocaleString('ar-DZ')} ${order.currency}`}</td>
                        <td className="px-4 py-3 text-surface-500">{new Date(order.createdAt).toLocaleDateString('ar-DZ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </OperationsPage>
  );
}
