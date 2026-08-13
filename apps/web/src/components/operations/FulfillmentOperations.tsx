'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageCheck, Search } from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { fulfillmentCenterApi } from '@/lib/api/operations';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import { FulfillmentWorkItem } from '@/types/operations';
import {
  InlineNotice,
  OperationalErrorState,
  OperationsDrawer,
  OperationsHeader,
  OperationsPage,
  PermissionDeniedState,
  ScopeChip,
  StatusPill,
  StoreRequiredState,
} from './OperationsPrimitives';

export function FulfillmentOperations() {
  const { selectedStore, selectedStoreId, isLoading: isStoreLoading, isPermissionDenied, error: storeError, retry: retryStores } = useStoreContext();
  const [items, setItems] = useState<FulfillmentWorkItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [state, setState] = useState('');
  const [shortage, setShortage] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<FulfillmentWorkItem | null>(null);
  const [detailError, setDetailError] = useState<SafeApiError | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => setPage(1), [search, selectedStoreId, shortage, state]);

  useEffect(() => {
    setItems([]);
    setTotalPages(1);
    setDetailId(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) {
      setItems([]);
      return;
    }
    let active = true;
    setIsLoading(true);
    setError(null);
    fulfillmentCenterApi.list(selectedStoreId, {
      page,
      limit: 20,
      state: state || undefined,
      search: search || undefined,
      shortage: shortage === '' ? undefined : shortage === 'true',
    })
      .then((response) => {
        if (!active) return;
        setItems(response.items ?? []);
        setTotalPages(Math.max(response.meta?.totalPages ?? 1, 1));
      })
      .catch((requestError: unknown) => { if (active) setError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [page, refreshKey, search, selectedStoreId, shortage, state]);

  useEffect(() => {
    if (!selectedStoreId || !detailId) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetail(null);
    setDetailLoading(true);
    setDetailError(null);
    fulfillmentCenterApi.detail(selectedStoreId, detailId)
      .then((response) => { if (active) setDetail(response); })
      .catch((requestError: unknown) => { if (active) setDetailError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [detailId, selectedStoreId]);

  const columns = useMemo<ColumnDef<FulfillmentWorkItem>[]>(() => [
    { id: 'order', header: 'الطلب', cell: (item) => <span className="font-data font-black text-brand-300">#{item.order.reference}</span>, minWidth: '130px' },
    { id: 'warehouse', header: 'المستودع', cell: (item) => item.warehouse ? <div><p className="font-semibold text-white">{item.warehouse.name}</p><p className="font-data mt-1 text-[10px] text-surface-600">{item.warehouse.code}</p></div> : <span className="text-surface-600">غير مخصص</span>, minWidth: '140px' },
    { id: 'state', header: 'حالة التجهيز', cell: (item) => <StatusPill status={item.order.fulfillmentState} />, minWidth: '140px' },
    { id: 'items', header: 'البنود', cell: (item) => <span className="font-data font-black">{item.items.length}</span>, align: 'center' },
    { id: 'quantities', header: 'محجوز / ملتقط / معبأ', cell: (item) => <span dir="ltr" className="font-data inline-block whitespace-nowrap text-surface-300">{sum(item, 'reservedQuantity')} / {sum(item, 'pickedQuantity')} / {sum(item, 'packedQuantity')}</span>, minWidth: '170px' },
    { id: 'shortage', header: 'النقص', cell: (item) => item.operational.hasShortage ? <span className="inline-flex items-center gap-1 text-xs font-bold text-red-300"><AlertTriangle className="h-3.5 w-3.5" /> {sum(item, 'shortageQuantity')}</span> : <span className="text-xs text-surface-600">لا يوجد</span>, minWidth: '100px' },
    { id: 'ready', header: 'التسليم للشحن', cell: (item) => item.operational.readyForShipment ? <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> جاهز</span> : <span className="text-xs text-surface-600">غير جاهز</span>, minWidth: '120px' },
    { id: 'activity', header: 'آخر نشاط', cell: (item) => <span className="whitespace-nowrap text-xs text-surface-500">{item.operational.latestActivityAt ? new Date(item.operational.latestActivityAt).toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</span>, minWidth: '150px' },
  ], []);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(draftSearch.trim());
  };

  return (
    <OperationsPage>
      <OperationsHeader eyebrow="FULFILLMENT FLOOR" title="المخزون والتجهيز" description="طابور القراءة التشغيلي من P1-5؛ المخزون والحجوزات والحالات الأساسية تظل تحت سلطة خدمات الخادم." actions={selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : undefined} />

      {isStoreLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" /> : isPermissionDenied ? <PermissionDeniedState /> : storeError ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} /> : !selectedStoreId ? <StoreRequiredState /> : (
        <>
          <InlineNotice tone="neutral">هذه الواجهة للقراءة الآمنة فقط في P1-6. لا تعرض تعديلًا مباشرًا للمخزون ولا تتجاوز انتقالات FulfillmentStatus القانونية.</InlineNotice>
          <div className="amos-panel flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between">
            <form onSubmit={submitSearch} className="flex w-full max-w-md items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute end-3 top-3 h-4 w-4 text-surface-600" />
                <input value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} maxLength={100} placeholder="رقم الطلب" className="amos-field w-full pe-10" />
              </div>
              <button type="submit" className="h-10 border border-brand-500 bg-brand-500/10 px-4 text-xs font-black text-brand-200 transition hover:bg-brand-500/20">بحث</button>
            </form>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select value={state} onChange={(event) => setState(event.target.value)} className="amos-field min-w-44">
                <option value="">كل حالات التجهيز</option>
                <option value="UNALLOCATED">غير مخصص</option>
                <option value="RESERVED">محجوز</option>
                <option value="PICKING">قيد الالتقاط</option>
                <option value="PACKED">معبأ</option>
                <option value="READY">جاهز للشحن</option>
                <option value="RELEASED">محرر</option>
                <option value="CANCELLED">ملغى</option>
              </select>
              <select value={shortage} onChange={(event) => setShortage(event.target.value)} className="amos-field min-w-40">
                <option value="">كل حالات النقص</option>
                <option value="true">يوجد نقص</option>
                <option value="false">بدون نقص</option>
              </select>
            </div>
          </div>

          {error && items.length === 0 ? <OperationalErrorState error={error} onRetry={() => setRefreshKey((current) => current + 1)} /> : (
            <DataTable data={items} columns={columns} rowKey={(item) => item.order.orderId} isLoading={isLoading} serverPagination page={page} totalPages={totalPages} onPageChange={setPage} onRowClick={(item) => setDetailId(item.order.orderId)} emptyState={<EmptyState title="طابور التجهيز فارغ" description="لا توجد طلبات مطابقة لنطاق المتجر والفلاتر الحالية." icon={<PackageCheck className="h-7 w-7 text-surface-500" />} />} className="rounded-none shadow-none" />
          )}
        </>
      )}

      {detailId && (
        <OperationsDrawer title={detail ? `الطلب #${detail.order.reference}` : 'تفاصيل التجهيز'} subtitle="كميات الطلب والحجز والالتقاط والتعبئة" onClose={() => setDetailId(null)}>
          {detailLoading ? <LoadingState text="جاري تحميل التفاصيل…" /> : detailError ? <OperationalErrorState error={detailError} onRetry={() => { const current = detailId; setDetailId(null); setTimeout(() => setDetailId(current), 0); }} /> : detail ? <FulfillmentDetail item={detail} /> : null}
        </OperationsDrawer>
      )}
    </OperationsPage>
  );
}

function sum(item: FulfillmentWorkItem, key: 'reservedQuantity' | 'pickedQuantity' | 'packedQuantity' | 'shortageQuantity') {
  return item.items.reduce((total, line) => total + line[key], 0);
}

function FulfillmentDetail({ item }: { item: FulfillmentWorkItem }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="amos-panel p-3"><p className="text-[10px] text-surface-600">الحالة</p><div className="mt-2"><StatusPill status={item.order.fulfillmentState} /></div></div>
        <div className="amos-panel p-3"><p className="text-[10px] text-surface-600">المستودع</p><p className="mt-2 text-xs font-bold text-white">{item.warehouse?.name || 'غير مخصص'}</p></div>
        <div className="amos-panel p-3"><p className="text-[10px] text-surface-600">جاهزية الشحن</p><p className={`mt-2 text-xs font-bold ${item.operational.readyForShipment ? 'text-emerald-300' : 'text-surface-500'}`}>{item.operational.readyForShipment ? 'جاهز' : 'غير جاهز'}</p></div>
      </div>
      {item.operational.hasShortage && <InlineNotice>يوجد نقص مسجل. يمنع الخادم الانتقال إلى READY حتى معالجة النقص وفق قواعد P1-5.</InlineNotice>}
      <section className="amos-panel overflow-hidden">
        <div className="border-b border-surface-800 px-4 py-3"><h3 className="text-xs font-black text-white">بنود التجهيز</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-right text-xs">
            <thead className="border-b border-surface-800 bg-surface-950/60 text-surface-500"><tr><th className="px-4 py-3">المنتج</th><th className="px-4 py-3 text-center">مطلوب</th><th className="px-4 py-3 text-center">محجوز</th><th className="px-4 py-3 text-center">ملتقط</th><th className="px-4 py-3 text-center">معبأ</th><th className="px-4 py-3 text-center">نقص</th></tr></thead>
            <tbody className="divide-y divide-surface-800">{item.items.map((line) => <tr key={line.orderItemId}><td className="px-4 py-3"><p className="font-bold text-surface-200">{line.productName}</p><p className="font-data mt-1 text-[10px] text-surface-600">{line.sku || line.variantName || '—'}</p></td><Quantity value={line.orderedQuantity} /><Quantity value={line.reservedQuantity} /><Quantity value={line.pickedQuantity} /><Quantity value={line.packedQuantity} /><Quantity value={line.shortageQuantity} alert={line.shortageQuantity > 0} /></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Quantity({ value, alert = false }: { value: number; alert?: boolean }) {
  return <td className={`font-data px-4 py-3 text-center font-black ${alert ? 'text-red-300' : 'text-surface-300'}`}>{value}</td>;
}
