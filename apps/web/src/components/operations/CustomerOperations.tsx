'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { History, PackageCheck, Phone, RotateCcw, Search, ShieldCheck, ShoppingBag, UserRound } from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { customerOperationsApi } from '@/lib/api/customers';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import {
  CustomerOperationsListItem,
  CustomerOperationsProfile,
  CustomerOrderHistoryItem,
} from '@/types/customers';
import {
  InlineNotice,
  MetricTile,
  OperationalErrorState,
  OperationsDrawer,
  OperationsHeader,
  OperationsPage,
  PermissionDeniedState,
  ScopeChip,
  StatusPill,
  StoreRequiredState,
} from './OperationsPrimitives';

const dzd = new Intl.NumberFormat('ar-DZ', { style: 'currency', currency: 'DZD', maximumFractionDigits: 0 });

export function CustomerOperations({ initialCustomerId = null }: { initialCustomerId?: string | null }) {
  const { selectedStore, selectedStoreId, isLoading: storeLoading, isPermissionDenied, error: storeError, retry: retryStores } = useStoreContext();
  const [loadedRows, setRows] = useState<CustomerOperationsListItem[]>([]);
  const [listStoreId, setListStoreId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(initialCustomerId);
  const [loadedDetail, setDetail] = useState<CustomerOperationsProfile | null>(null);
  const [detailStoreId, setDetailStoreId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<SafeApiError | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [history, setHistory] = useState<CustomerOrderHistoryItem[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPages, setHistoryPages] = useState(0);
  const [historyError, setHistoryError] = useState<SafeApiError | null>(null);
  const rows = listStoreId === selectedStoreId ? loadedRows : [];
  const detail = detailStoreId === selectedStoreId ? loadedDetail : null;

  useEffect(() => setPage(1), [search, selectedStoreId]);

  useEffect(() => {
    setRows([]);
    setListStoreId(null);
    setTotalPages(0);
    setDetailId(initialCustomerId);
    setDetail(null);
    setDetailStoreId(null);
    setDetailError(null);
    setHistory([]);
    setHistoryPage(1);
    setHistoryPages(0);
    setHistoryError(null);
  }, [initialCustomerId, selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    let active = true;
    setLoading(true);
    setError(null);
    customerOperationsApi.list(selectedStoreId, { page, limit: 20, search: search || undefined })
      .then((response) => {
        if (!active) return;
        setRows(response.items ?? []);
        setListStoreId(selectedStoreId);
        setTotalPages(response.meta.totalPages ?? 0);
      })
      .catch((requestError: unknown) => { if (active) setError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, refreshKey, search, selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId || !detailId) return;
    let active = true;
    setDetail(null);
    setDetailStoreId(null);
    setDetailLoading(true);
    setDetailError(null);
    customerOperationsApi.detail(selectedStoreId, detailId)
      .then((response) => {
        if (!active) return;
        setDetail(response);
        setDetailStoreId(selectedStoreId);
      })
      .catch((requestError: unknown) => { if (active) setDetailError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [detailId, refreshKey, selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId || !detailId) return;
    let active = true;
    setHistory([]);
    setHistoryError(null);
    customerOperationsApi.orderHistory(selectedStoreId, detailId, historyPage, 10)
      .then((response) => {
        if (!active) return;
        setHistory(response.items ?? []);
        setHistoryPages(response.meta.totalPages ?? 0);
      })
      .catch((requestError: unknown) => { if (active) setHistoryError(toSafeApiError(requestError)); });
    return () => { active = false; };
  }, [detailId, historyPage, refreshKey, selectedStoreId]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(draftSearch.trim());
  };

  const columns = useMemo<ColumnDef<CustomerOperationsListItem>[]>(() => [
    { id: 'name', header: 'العميل', cell: (customer) => <span className="font-bold text-white">{customer.name}</span>, minWidth: '170px' },
    { id: 'phone', header: 'الهاتف', cell: (customer) => <span dir="ltr" className="font-data inline-block">{customer.primaryPhone}</span>, minWidth: '145px' },
    { id: 'location', header: 'الولاية / البلدية', cell: (customer) => customer.location ? `${customer.location.wilaya.nameAr || customer.location.wilaya.nameFr}${customer.location.commune ? ` · ${customer.location.commune}` : ''}` : '—', minWidth: '170px' },
    { id: 'orders', header: 'الطلبات', cell: (customer) => <span className="font-data font-black text-white">{customer.orderCount}</span>, minWidth: '90px' },
    { id: 'latest', header: 'آخر طلب', cell: (customer) => customer.latestOrder ? <div><span className="font-data font-bold text-brand-300">#{customer.latestOrder.reference}</span><p className="mt-1 text-[11px] text-surface-500">{new Date(customer.latestOrder.createdAt).toLocaleDateString('ar-DZ')}</p></div> : '—', minWidth: '135px' },
    { id: 'state', header: 'الحالة', cell: (customer) => <StatusPill status={customer.latestOrder?.state} />, minWidth: '120px' },
  ], []);

  return (
    <OperationsPage>
      <OperationsHeader eyebrow="CUSTOMER OPERATIONS" title="العملاء" description="ملفات تشغيلية مبنية على أدلة الطلبات داخل المتجر المحدد، دون خلط سجلات المتاجر أو اختلاق مؤشرات." actions={selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : undefined} />

      {storeLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" /> : isPermissionDenied ? <PermissionDeniedState /> : storeError ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} /> : !selectedStoreId ? <StoreRequiredState /> : (
        <>
          <div className="amos-panel flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
            <form onSubmit={submitSearch} className="flex w-full max-w-lg items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute end-3 top-3 h-4 w-4 text-surface-600" />
                <input value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} maxLength={80} className="amos-field w-full pe-9" placeholder="الاسم أو رقم الهاتف" />
              </div>
              <button type="submit" className="amos-button-primary h-10 px-4 text-xs">بحث</button>
            </form>
            <button type="button" onClick={() => setRefreshKey((current) => current + 1)} className="amos-button-secondary h-10 px-4 text-xs">تحديث</button>
          </div>

          {error ? <OperationalErrorState error={error} onRetry={() => setRefreshKey((current) => current + 1)} /> : (
            <DataTable
              data={rows}
              columns={columns}
              rowKey="id"
              isLoading={loading}
              serverPagination
              page={page}
              totalPages={Math.max(totalPages, 1)}
              onPageChange={setPage}
              onRowClick={(customer) => { setHistoryPage(1); setDetailId(customer.id); }}
              emptyState={<EmptyState title="لا يوجد عملاء في هذا المتجر" description="تظهر هنا فقط هويات العملاء المرتبطة بطلبات حقيقية داخل المتجر المحدد." icon={<UserRound className="h-7 w-7 text-brand-400" />} />}
            />
          )}
        </>
      )}

      {detailId && (
        <OperationsDrawer title={detail?.identity.name ?? 'ملف العميل'} subtitle="بيانات وتاريخ محصوران بالمتجر المحدد" onClose={() => { setDetailId(null); setDetail(null); setHistory([]); }}>
          {detailLoading ? <LoadingState text="جاري تحميل الملف التشغيلي…" /> : detailError ? <OperationalErrorState error={detailError} onRetry={() => setRefreshKey((current) => current + 1)} /> : detail ? (
            <CustomerProfile detail={detail} history={history} historyError={historyError} historyPage={historyPage} historyPages={historyPages} onHistoryPage={setHistoryPage} onHistoryRetry={() => setRefreshKey((current) => current + 1)} />
          ) : null}
        </OperationsDrawer>
      )}
    </OperationsPage>
  );
}

function CustomerProfile({ detail, history, historyError, historyPage, historyPages, onHistoryPage, onHistoryRetry }: {
  detail: CustomerOperationsProfile;
  history: CustomerOrderHistoryItem[];
  historyError: SafeApiError | null;
  historyPage: number;
  historyPages: number;
  onHistoryPage: (page: number) => void;
  onHistoryRetry: () => void;
}) {
  const confirmationRatio = detail.operations.confirmation.successRatio;
  const deliveryRatio = detail.operations.delivery.successRatio;
  return (
    <div className="space-y-5">
      <section className="amos-panel p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-lg font-black text-white">{detail.identity.name}</p>
            <p dir="ltr" className="font-data mt-2 text-sm text-brand-300">{detail.identity.primaryPhone}</p>
            {detail.identity.secondaryPhone && <p dir="ltr" className="font-data mt-1 text-xs text-surface-500">{detail.identity.secondaryPhone}</p>}
          </div>
          <Phone className="h-5 w-5 text-brand-400" />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <MetricTile label="إجمالي الطلبات" value={detail.commerce.totalOrders} detail="طلبات غير مسودة في المتجر الحالي" icon={<ShoppingBag className="h-4 w-4" />} />
        <MetricTile label="تم التسليم" value={detail.commerce.deliveredOrders} detail="دليل تسليم قانوني بلا دليل مرتجع" icon={<PackageCheck className="h-4 w-4" />} tone="success" />
        <MetricTile label="المرتجعات" value={detail.commerce.returnedOrders} detail="حالة مرتجع أو شحنة مرتجعة موثقة" icon={<RotateCcw className="h-4 w-4" />} tone="attention" />
        <MetricTile label="قيمة الطلبات" value={dzd.format(detail.commerce.historicalOrderValue)} detail="مجموع القيم التجارية التاريخية" icon={<History className="h-4 w-4" />} />
      </div>

      <section className="amos-panel p-4">
        <h3 className="text-xs font-black text-white">مؤشرات الدليل التشغيلي</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Reliability label="نجاح التأكيد" ratio={confirmationRatio} sample={detail.operations.confirmation.terminalSample} minimum={detail.operations.confirmation.minimumSample} />
          <Reliability label="نجاح التوصيل" ratio={deliveryRatio} sample={detail.operations.delivery.terminalSample} minimum={detail.operations.delivery.minimumSample} />
        </div>
        <p className="mt-3 text-[11px] leading-5 text-surface-500">مقام التوصيل = المسلّم + المرتجع. مقام التأكيد = المؤكد + المرفوض + المنتهي. لا تُعرض نسبة قبل الحد الأدنى للعينة.</p>
      </section>

      {detail.duplicateReview.flagged && (
        <InlineNotice>
          <div>
            <p className="font-bold">توجد هويات أخرى لها تداخل مؤكد في رقم هاتف مُطبّع.</p>
            <ul className="mt-1 space-y-1 text-surface-400">
              {detail.duplicateReview.candidates.map((candidate) => <li key={candidate.id}>{candidate.name} · {candidate.phoneEnding}</li>)}
            </ul>
            <p className="mt-1 text-surface-500">لا يدمج AMOS هذه السجلات تلقائيًا.</p>
          </div>
        </InlineNotice>
      )}

      <section className="amos-panel p-4">
        <h3 className="text-xs font-black text-white">عناوين مثبتة بطلبات هذا المتجر</h3>
        <div className="mt-3 space-y-3">
          {detail.addresses.length ? detail.addresses.map((address, index) => (
            <div key={`${address.wilaya.id}-${address.commune}-${index}`} className="border border-surface-800 p-3 text-xs">
              <p className="font-bold text-surface-200">{address.wilaya.nameAr || address.wilaya.nameFr}{address.commune ? ` · ${address.commune}` : ''}</p>
              <p className="mt-1 leading-5 text-surface-400">{address.address}</p>
            </div>
          )) : <p className="text-xs text-surface-500">لا يوجد عنوان مؤكد في لقطات طلبات هذا المتجر.</p>}
        </div>
      </section>

      <section className="amos-panel overflow-hidden">
        <div className="border-b border-surface-800 p-4">
          <h3 className="text-xs font-black text-white">سجل الطلبات التجاري</h3>
          <p className="mt-1 text-[11px] text-surface-500">الأسماء والخيارات والأسعار من لقطات P1-9 غير القابلة لإعادة تفسيرها من الكتالوج الحي.</p>
        </div>
        {historyError ? <div className="p-4"><OperationalErrorState error={historyError} onRetry={onHistoryRetry} /></div> : history.length ? (
          <div className="divide-y divide-surface-800">
            {history.map((order) => <OrderHistoryRow key={order.id} order={order} />)}
          </div>
        ) : <div className="p-5 text-center text-xs text-surface-500">لا توجد طلبات في هذه الصفحة.</div>}
        {historyPages > 1 && <div className="flex items-center justify-between border-t border-surface-800 p-3 text-xs"><button disabled={historyPage <= 1} onClick={() => onHistoryPage(historyPage - 1)} className="amos-button-secondary h-8 px-3 disabled:opacity-40">السابق</button><span className="font-data text-surface-500">{historyPage} / {historyPages}</span><button disabled={historyPage >= historyPages} onClick={() => onHistoryPage(historyPage + 1)} className="amos-button-secondary h-8 px-3 disabled:opacity-40">التالي</button></div>}
      </section>

      <InlineNotice tone="neutral">ملاحظات العميل وإدارة الحظر مؤجلتان: الحقول القديمة غير مرتبطة بمتجر أو مؤلف أو سجل تدقيق كافٍ، لذلك لم تُضف واجهة تعديل غير آمنة.</InlineNotice>
    </div>
  );
}

function Reliability({ label, ratio, sample, minimum }: { label: string; ratio: number | null; sample: number; minimum: number }) {
  return <div className="border border-surface-800 p-3"><div className="flex items-center justify-between"><p className="text-xs font-bold text-surface-300">{label}</p><ShieldCheck className="h-4 w-4 text-brand-400" /></div><p className="font-data mt-2 text-xl font-black text-white">{ratio === null ? '—' : `${ratio}%`}</p><p className="mt-1 text-[11px] text-surface-500">عينة نهائية: {sample} · الحد الأدنى: {minimum}</p></div>;
}

function OrderHistoryRow({ order }: { order: CustomerOrderHistoryItem }) {
  return (
    <article className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><Link href={`/dashboard/orders?orderId=${encodeURIComponent(order.id)}`} className="font-data font-black text-brand-300 hover:text-brand-200">#{order.reference}</Link><p className="mt-1 text-[11px] text-surface-500">{new Date(order.createdAt).toLocaleString('ar-DZ')}</p></div>
        <div className="flex items-center gap-2"><StatusPill status={order.commerceState} /><span className="font-data text-sm font-black text-white">{order.totals.currency === 'DZD' ? dzd.format(order.totals.total) : `${order.totals.total} ${order.totals.currency}`}</span></div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-surface-500"><Evidence label="تأكيد" value={order.confirmation?.state} /><Evidence label="تجهيز" value={order.fulfillmentState} /><Evidence label="شحن" value={order.shipmentState} /><Evidence label="مرتجع" value={order.returnState} /><Evidence label="COD" value={order.codState} /></div>
      <div className="mt-3 space-y-1 border-t border-surface-800 pt-3 text-xs text-surface-400">{order.commercialSnapshot.items.map((item) => <p key={item.id}>{item.quantity} × {item.productName}{item.variantName ? ` — ${item.variantName}` : ''}{item.selectedAttributes.length ? ` (${item.selectedAttributes.map((attribute) => `${attribute.attributeName}: ${attribute.value}`).join('، ')})` : ''}</p>)}</div>
    </article>
  );
}

function Evidence({ label, value }: { label: string; value?: string | null }) {
  return <span className="border border-surface-800 px-2 py-1">{label}: {value ?? '—'}</span>;
}
