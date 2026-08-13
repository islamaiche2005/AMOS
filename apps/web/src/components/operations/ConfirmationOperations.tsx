'use client';

import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { PhoneCall, Search } from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { confirmationCenterApi } from '@/lib/api/operations';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import { ConfirmationWorkItem } from '@/types/operations';
import {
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

export function ConfirmationOperations() {
  const { selectedStore, selectedStoreId, isLoading: isStoreLoading, isPermissionDenied, error: storeError, retry: retryStores } = useStoreContext();
  const [items, setItems] = useState<ConfirmationWorkItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [state, setState] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConfirmationWorkItem | null>(null);
  const [detailError, setDetailError] = useState<SafeApiError | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => setPage(1), [search, selectedStoreId, state]);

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
    confirmationCenterApi.list(selectedStoreId, { page, limit: 20, state: state || undefined, search: search || undefined })
      .then((response) => {
        if (!active) return;
        setItems(response.items ?? []);
        setTotalPages(Math.max(response.meta?.totalPages ?? 1, 1));
      })
      .catch((requestError: unknown) => {
        if (active) setError(toSafeApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [page, refreshKey, search, selectedStoreId, state]);

  useEffect(() => {
    if (!selectedStoreId || !detailId) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetail(null);
    setDetailLoading(true);
    setDetailError(null);
    confirmationCenterApi.detail(selectedStoreId, detailId)
      .then((response) => { if (active) setDetail(response); })
      .catch((requestError: unknown) => { if (active) setDetailError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [detailId, selectedStoreId]);

  const columns = useMemo<ColumnDef<ConfirmationWorkItem>[]>(() => [
    { id: 'order', header: 'الطلب', cell: (item) => <span className="font-data font-black text-brand-300">#{item.order.orderNumber}</span>, minWidth: '130px' },
    { id: 'customer', header: 'العميل', cell: (item) => <span className="font-semibold text-white">{item.customer.name || '—'}</span>, minWidth: '150px' },
    { id: 'phone', header: 'الهاتف', cell: (item) => <span dir="ltr" className="font-data inline-block">{item.customer.phone || '—'}</span>, minWidth: '140px' },
    { id: 'wilaya', header: 'الولاية', cell: (item) => item.delivery.wilaya?.nameAr || item.delivery.wilaya?.nameFr || '—', minWidth: '120px' },
    { id: 'total', header: 'الإجمالي', cell: (item) => <span className="font-data whitespace-nowrap font-bold text-white">{item.commercial.currency === 'DZD' ? dzd.format(Number(item.commercial.total)) : `${Number(item.commercial.total).toLocaleString('ar-DZ')} ${item.commercial.currency}`}</span>, minWidth: '120px' },
    { id: 'state', header: 'التأكيد', cell: (item) => <StatusPill status={item.confirmationState} />, minWidth: '130px' },
    { id: 'assignee', header: 'المسند إليه', cell: (item) => item.operational.assignee?.name || 'غير مسند', minWidth: '130px' },
    { id: 'attempts', header: 'المحاولات', cell: (item) => <span className="font-data font-bold">{item.operational.attemptCount}</span>, align: 'center' },
    { id: 'lastAttempt', header: 'آخر محاولة', cell: (item) => item.operational.lastAttemptAt ? <div><StatusPill status={item.operational.lastAttemptOutcome} /><p className="mt-1 text-[10px] text-surface-600">{new Date(item.operational.lastAttemptAt).toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short' })}</p></div> : <span className="text-surface-600">لا توجد</span>, minWidth: '150px' },
  ], []);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(draftSearch.trim());
  };

  return (
    <OperationsPage>
      <OperationsHeader eyebrow="CONFIRMATION QUEUE" title="مركز التأكيد" description="طابور حقيقي من خدمة P1-3، مقيد بالمستأجر والمتجر وصلاحيات التأكيد." actions={selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : undefined} />

      {isStoreLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" /> : isPermissionDenied ? <PermissionDeniedState /> : storeError ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} /> : !selectedStoreId ? <StoreRequiredState /> : (
        <>
          <div className="amos-panel flex flex-col gap-3 p-3 md:flex-row md:items-center md:justify-between">
            <form onSubmit={submitSearch} className="flex w-full max-w-md items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute end-3 top-3 h-4 w-4 text-surface-600" />
                <input value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} maxLength={100} placeholder="رقم الطلب أو الهاتف" className="amos-field w-full pe-10" />
              </div>
              <button type="submit" className="h-10 border border-brand-500 bg-brand-500/10 px-4 text-xs font-black text-brand-200 transition hover:bg-brand-500/20">بحث</button>
            </form>
            <select value={state} onChange={(event) => setState(event.target.value)} className="amos-field min-w-48">
              <option value="">كل حالات التأكيد</option>
              <option value="PENDING">قيد الانتظار</option>
              <option value="ATTEMPTING">جارٍ التواصل</option>
              <option value="CONFIRMED">مؤكد</option>
              <option value="REJECTED">مرفوض</option>
              <option value="EXPIRED">منتهي</option>
              <option value="NOT_REQUIRED">لا يحتاج تأكيدًا</option>
            </select>
          </div>

          {error && items.length === 0 ? <OperationalErrorState error={error} onRetry={() => setRefreshKey((current) => current + 1)} /> : (
            <DataTable data={items} columns={columns} rowKey={(item) => item.order.id} isLoading={isLoading} serverPagination page={page} totalPages={totalPages} onPageChange={setPage} onRowClick={(item) => setDetailId(item.order.id)} emptyState={<EmptyState title="طابور التأكيد فارغ" description="لا توجد طلبات مطابقة للفلاتر الحالية." icon={<PhoneCall className="h-7 w-7 text-surface-500" />} />} className="rounded-none shadow-none" />
          )}
        </>
      )}

      {detailId && (
        <OperationsDrawer title={detail ? `الطلب #${detail.order.orderNumber}` : 'تفاصيل التأكيد'} subtitle="عرض للقراءة فقط في هذه المرحلة" onClose={() => setDetailId(null)}>
          {detailLoading ? <LoadingState text="جاري تحميل التفاصيل…" /> : detailError ? <OperationalErrorState error={detailError} onRetry={() => { const current = detailId; setDetailId(null); setTimeout(() => setDetailId(current), 0); }} /> : detail ? <ConfirmationDetail item={detail} /> : null}
        </OperationsDrawer>
      )}
    </OperationsPage>
  );
}

function ConfirmationDetail({ item }: { item: ConfirmationWorkItem }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <DetailField label="الحالة"><StatusPill status={item.confirmationState} /></DetailField>
        <DetailField label="المحاولات"><span className="font-data text-lg font-black text-white">{item.operational.attemptCount}</span></DetailField>
        <DetailField label="المسند إليه">{item.operational.assignee?.name || 'غير مسند'}</DetailField>
      </div>
      <section className="amos-panel p-4">
        <h3 className="text-xs font-black text-white">العميل والتوصيل</h3>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <div><dt className="text-surface-600">الاسم</dt><dd className="mt-1 text-surface-200">{item.customer.name || '—'}</dd></div>
          <div><dt className="text-surface-600">الهاتف</dt><dd dir="ltr" className="font-data mt-1 text-right text-surface-200">{item.customer.phone || '—'}</dd></div>
          <div><dt className="text-surface-600">الولاية</dt><dd className="mt-1 text-surface-200">{item.delivery.wilaya?.nameAr || '—'}</dd></div>
          <div><dt className="text-surface-600">نمط التوصيل</dt><dd className="mt-1 text-surface-200">{item.delivery.mode === 'STOP_DESK' ? 'مكتب / Stop Desk' : 'توصيل منزلي'}</dd></div>
          <div className="sm:col-span-2"><dt className="text-surface-600">العنوان</dt><dd className="mt-1 text-surface-200">{item.delivery.address || '—'}</dd></div>
        </dl>
      </section>
      <section className="amos-panel overflow-hidden">
        <div className="border-b border-surface-800 px-4 py-3"><h3 className="text-xs font-black text-white">بنود الطلب</h3></div>
        <div className="divide-y divide-surface-800">
          {item.commercial.items.map((line, index) => <div key={`${line.productId ?? line.productName}-${index}`} className="flex items-center justify-between gap-3 px-4 py-3 text-xs"><div><p className="font-bold text-surface-200">{line.productName}</p><p className="mt-1 text-surface-600">{line.variantName || 'بدون متغير'}</p></div><span className="font-data text-surface-300">{line.quantity} × {Number(line.unitPrice).toLocaleString('ar-DZ')}</span></div>)}
        </div>
        <div className="flex items-center justify-between border-t border-surface-800 bg-surface-950/50 px-4 py-3"><span className="text-xs text-surface-500">الإجمالي</span><span className="font-data font-black text-white">{item.commercial.currency === 'DZD' ? dzd.format(Number(item.commercial.total)) : `${item.commercial.total} ${item.commercial.currency}`}</span></div>
      </section>
      <section className="amos-panel p-4">
        <h3 className="text-xs font-black text-white">سجل المحاولات</h3>
        {item.attempts?.length ? <div className="mt-3 space-y-2">{item.attempts.map((attempt) => <div key={attempt.id} className="flex items-center justify-between gap-3 border border-surface-800 bg-surface-950/50 p-3"><StatusPill status={attempt.outcome} /><span className="text-[11px] text-surface-500">{new Date(attempt.occurredAt).toLocaleString('ar-DZ')}</span></div>)}</div> : <p className="mt-3 text-xs text-surface-600">لا توجد محاولات مسجلة.</p>}
      </section>
    </div>
  );
}

function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="amos-panel p-3"><p className="text-[10px] font-bold text-surface-600">{label}</p><div className="mt-2 text-xs text-surface-200">{children}</div></div>;
}
