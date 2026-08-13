'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Boxes, CheckCheck, Clock3, PackageCheck, ShoppingBag, Truck } from 'lucide-react';
import { DashboardApi, DashboardOverview } from '@/lib/api/dashboard';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import { LoadingState } from '@/components/ui/LoadingState';
import { EmptyState } from '@/components/ui/EmptyState';
import { useStoreContext } from '@/components/layout/StoreContext';
import {
  InlineNotice,
  MetricTile,
  OperationalErrorState,
  OperationsHeader,
  OperationsPage,
  RetryButton,
  ScopeChip,
  StatusPill,
} from './OperationsPrimitives';

const numberFormatter = new Intl.NumberFormat('ar-DZ');
const currencyFormatter = new Intl.NumberFormat('ar-DZ', { style: 'currency', currency: 'DZD', maximumFractionDigits: 0 });

export function OperationsHome() {
  const { selectedStore } = useStoreContext();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(() => setRefreshKey((current) => current + 1), []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    DashboardApi.getOverview()
      .then((overview) => {
        if (active) setData(overview);
      })
      .catch((requestError: unknown) => {
        if (active) setError(toSafeApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [refreshKey]);

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="AMOS COMMAND"
        title="لوحة التشغيل"
        description="ملخص فعلي لحركة الطلبات والمخزون والشحن عبر نطاق المستأجر الحالي."
        actions={<><ScopeChip>كل المتاجر</ScopeChip><RetryButton onClick={load} /></>}
      />

      {selectedStore && (
        <InlineNotice tone="neutral">
          المتجر المحدد هو «{selectedStore.name}»، لكن واجهة لوحة التحكم الحالية مجمعة على مستوى المستأجر ولا تدعم تصفية المتجر. لم تُطبّق تصفية وهمية.
        </InlineNotice>
      )}

      {isLoading && !data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => <LoadingState key={item} mode="card" className="rounded-none" />)}
        </div>
      ) : error && !data ? (
        <OperationalErrorState error={error} onRetry={load} />
      ) : data ? (
        <>
          <section aria-labelledby="handoff-title" className="amos-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-surface-800 px-4 py-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-400">LIVE HANDOFF</p>
                <h2 id="handoff-title" className="mt-1 text-sm font-black text-white">مسار العمليات</h2>
              </div>
              <span className="text-[11px] text-surface-500">بيانات مباشرة من /dashboard/overview</span>
            </div>
            <div className="grid divide-y divide-surface-800 md:grid-cols-4 md:divide-x md:divide-x-reverse md:divide-y-0">
              {[
                { label: 'الطلبات', value: data.orders.total, note: 'إجمالي الطلبات' },
                { label: 'التأكيد', value: data.orders.pending, note: 'إسقاط Order.status المعلّق' },
                { label: 'التجهيز', value: data.orders.processing, note: 'إسقاط Order.status التشغيلي' },
                { label: 'الشحن', value: data.shipping.pending, note: 'شحنات قيد التنفيذ' },
              ].map((stage, index) => (
                <div key={stage.label} className="relative flex items-center gap-3 px-4 py-4">
                  <span className="font-data grid h-7 w-7 shrink-0 place-items-center border border-brand-500/30 bg-brand-500/10 text-xs font-black text-brand-300">{index + 1}</span>
                  <div>
                    <p className="text-xs font-bold text-surface-300">{stage.label}</p>
                    <p className="font-data mt-0.5 text-lg font-black text-white">{numberFormatter.format(stage.value)}</p>
                    <p className="mt-0.5 text-[10px] text-surface-600">{stage.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section aria-label="مؤشرات التشغيل" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricTile label="إجمالي الطلبات" value={numberFormatter.format(data.orders.total)} detail="عدد حقيقي على مستوى المستأجر" icon={<ShoppingBag className="h-4 w-4" />} />
            <MetricTile label="بانتظار التأكيد" value={numberFormatter.format(data.orders.pending)} detail="إسقاط توافق من Order.status، وليس عداد ConfirmationStatus مستقلًا" icon={<Clock3 className="h-4 w-4" />} tone="attention" />
            <MetricTile label="طلبات مؤكدة" value={numberFormatter.format(data.orders.confirmed)} detail="إسقاط توافق من Order.status" icon={<CheckCheck className="h-4 w-4" />} tone="success" />
            <MetricTile label="عبء التجهيز" value={numberFormatter.format(data.orders.processing)} detail="إسقاط حالة الطلب؛ عداد FulfillmentStatus المستقل مؤجل" icon={<PackageCheck className="h-4 w-4" />} />
            <MetricTile label="جاهز للشحن" unavailable detail="لا يعرّض endpoint الحالي عداد FulfillmentStatus.READY آمنًا" icon={<Truck className="h-4 w-4" />} />
            <MetricTile label="تم الشحن" value={numberFormatter.format(data.orders.shipped)} detail="طلبات SHIPPED وIN_TRANSIT" icon={<Truck className="h-4 w-4" />} />
            <MetricTile label="تم التسليم" value={numberFormatter.format(data.orders.delivered)} detail="طلبات DELIVERED وCOMPLETED" icon={<CheckCheck className="h-4 w-4" />} tone="success" />
            <MetricTile label="تحذيرات المخزون" value={numberFormatter.format(data.products.lowStock)} detail="مخزون منخفض أو نافد من endpoint الحالي" icon={<Boxes className="h-4 w-4" />} tone={data.products.lowStock > 0 ? 'attention' : 'success'} />
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            <div className="amos-panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-surface-800 px-4 py-3">
                <div>
                  <h2 className="text-sm font-black text-white">أحدث الطلبات</h2>
                  <p className="mt-1 text-[11px] text-surface-500">آخر عشرة طلبات من المصدر التشغيلي</p>
                </div>
              </div>
              {data.latestOrders.length === 0 ? (
                <EmptyState title="لا توجد طلبات" description="لم يسجل نطاق المستأجر أي طلبات بعد." className="m-4 min-h-48" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-right text-xs">
                    <thead className="border-b border-surface-800 bg-surface-950/60 text-surface-500">
                      <tr><th className="px-4 py-3 font-bold">الطلب</th><th className="px-4 py-3 font-bold">العميل</th><th className="px-4 py-3 font-bold">الحالة</th><th className="px-4 py-3 font-bold">الإجمالي</th><th className="px-4 py-3 font-bold">الوقت</th></tr>
                    </thead>
                    <tbody className="divide-y divide-surface-800">
                      {data.latestOrders.map((order) => (
                        <tr key={order.id} className="text-surface-300 transition hover:bg-surface-800/40">
                          <td className="font-data px-4 py-3 font-bold text-brand-300">#{order.orderNumber}</td>
                          <td className="px-4 py-3">{order.customerName || '—'}</td>
                          <td className="px-4 py-3"><StatusPill status={order.status} /></td>
                          <td className="font-data px-4 py-3">{currencyFormatter.format(Number(order.total))}</td>
                          <td className="px-4 py-3 text-surface-500">{new Date(order.createdAt).toLocaleDateString('ar-DZ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="amos-panel p-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-300" />
                <h2 className="text-sm font-black text-white">نبض المخزون والشحن</h2>
              </div>
              <dl className="mt-4 divide-y divide-surface-800 border-y border-surface-800">
                <div className="flex items-center justify-between py-3"><dt className="text-xs text-surface-400">مخزون منخفض/نافد</dt><dd className="font-data text-sm font-black text-amber-300">{numberFormatter.format(data.products.lowStock)}</dd></div>
                <div className="flex items-center justify-between py-3"><dt className="text-xs text-surface-400">شحنات قيد التنفيذ</dt><dd className="font-data text-sm font-black text-white">{numberFormatter.format(data.shipping.pending)}</dd></div>
                <div className="flex items-center justify-between py-3"><dt className="text-xs text-surface-400">شحنات مسلّمة</dt><dd className="font-data text-sm font-black text-emerald-300">{numberFormatter.format(data.shipping.delivered)}</dd></div>
                <div className="flex items-center justify-between py-3"><dt className="text-xs text-surface-400">شحنات مرتجعة</dt><dd className="font-data text-sm font-black text-red-300">{numberFormatter.format(data.shipping.returned)}</dd></div>
              </dl>
            </div>
          </section>
        </>
      ) : null}
    </OperationsPage>
  );
}
