'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  PackageOpen,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ColumnDef, DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { inventoryOperationsApi, InventoryWarehouseSummary } from '@/lib/api/inventory';
import {
  ReturnOperationsDetail,
  ReturnOperationsListItem,
  returnOperationsApi,
} from '@/lib/api/returns';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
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

type ReturnAction = 'transit' | 'receive' | 'inspect' | 'close';

const actionCopy: Record<ReturnAction, { title: string; confirm: string; description: string }> = {
  transit: {
    title: 'تأكيد بدء رحلة الإرجاع',
    confirm: 'وضعه في الطريق',
    description: 'يسجل دليل انتقال المرتجع فقط، ولا يغيّر حالة الشحنة أو المخزون.',
  },
  receive: {
    title: 'استلام المرتجع',
    confirm: 'تأكيد الاستلام',
    description: 'ينقل الكمية إلى حاوية مرتجع غير قابلة للبيع. لا يصبح أي مخزون متاحًا قبل الفحص.',
  },
  inspect: {
    title: 'اعتماد نتيجة الفحص',
    confirm: 'تأكيد التصنيف',
    description: 'القابل للبيع وحده يعود إلى الرصيد المتاح. التالف يبقى معزولًا وغير قابل للبيع.',
  },
  close: {
    title: 'إغلاق حالة المرتجع',
    confirm: 'إغلاق الحالة',
    description: 'يغلق العمل التشغيلي فقط ولا يغيّر تحصيل أو تسوية COD تلقائيًا.',
  },
};

export function ReturnsOperations() {
  const {
    selectedStore,
    selectedStoreId,
    isLoading: storeLoading,
    isPermissionDenied,
    error: storeError,
    retry: retryStores,
  } = useStoreContext();
  const currentStoreRef = useRef<string | null>(selectedStoreId);
  currentStoreRef.current = selectedStoreId;

  const [loadedRows, setRows] = useState<ReturnOperationsListItem[]>([]);
  const [listStoreId, setListStoreId] = useState<string | null>(null);
  const [warehouses, setWarehouses] = useState<InventoryWarehouseSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [draftReference, setDraftReference] = useState('');
  const [orderReference, setOrderReference] = useState('');
  const [inspectionPending, setInspectionPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [loadedDetail, setDetail] = useState<ReturnOperationsDetail | null>(null);
  const [detailStoreId, setDetailStoreId] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<SafeApiError | null>(null);

  const [action, setAction] = useState<ReturnAction | null>(null);
  const [actionWarehouseId, setActionWarehouseId] = useState('');
  const [dispositions, setDispositions] = useState<Record<string, 'RESTOCK' | 'DAMAGED'>>({});
  const [note, setNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [mutationError, setMutationError] = useState<SafeApiError | null>(null);
  const [mutationSuccess, setMutationSuccess] = useState<string | null>(null);

  const rows = listStoreId === selectedStoreId ? loadedRows : [];
  const detail = detailStoreId === selectedStoreId ? loadedDetail : null;

  useEffect(() => setPage(1), [inspectionPending, orderReference, selectedStoreId, status, warehouseId]);

  useEffect(() => {
    setRows([]);
    setListStoreId(null);
    setWarehouses([]);
    setPage(1);
    setTotalPages(1);
    setStatus('');
    setWarehouseId('');
    setOrderReference('');
    setDraftReference('');
    setInspectionPending(false);
    setDetailId(null);
    setDetail(null);
    setDetailStoreId(null);
    setAction(null);
    setConfirmOpen(false);
    setMutationError(null);
    setMutationSuccess(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    let active = true;
    const storeAtStart = selectedStoreId;
    inventoryOperationsApi.warehouses(storeAtStart, { page: 1, limit: 100, active: true })
      .then((response) => {
        if (active && currentStoreRef.current === storeAtStart) setWarehouses(response.items ?? []);
      })
      .catch(() => { if (active) setWarehouses([]); });
    return () => { active = false; };
  }, [refreshKey, selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    let active = true;
    const storeAtStart = selectedStoreId;
    setLoading(true);
    setError(null);
    returnOperationsApi.list(storeAtStart, {
      page,
      limit: 20,
      status: status || undefined,
      warehouseId: warehouseId || undefined,
      orderReference: orderReference || undefined,
      inspectionPending: inspectionPending || undefined,
    })
      .then((response) => {
        if (!active || currentStoreRef.current !== storeAtStart) return;
        setRows(response.items ?? []);
        setListStoreId(storeAtStart);
        setTotalPages(Math.max(response.meta?.totalPages ?? 1, 1));
      })
      .catch((requestError: unknown) => { if (active) setError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [inspectionPending, orderReference, page, refreshKey, selectedStoreId, status, warehouseId]);

  useEffect(() => {
    if (!selectedStoreId || !detailId) return;
    let active = true;
    const storeAtStart = selectedStoreId;
    setDetail(null);
    setDetailStoreId(null);
    setDetailLoading(true);
    setDetailError(null);
    returnOperationsApi.detail(storeAtStart, detailId)
      .then((response) => {
        if (!active || currentStoreRef.current !== storeAtStart) return;
        setDetail(response);
        setDetailStoreId(storeAtStart);
      })
      .catch((requestError: unknown) => { if (active) setDetailError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [detailId, refreshKey, selectedStoreId]);

  const columns = useMemo<ColumnDef<ReturnOperationsListItem>[]>(() => [
    {
      id: 'order',
      header: 'المرتجع / الطلب',
      minWidth: '190px',
      cell: (item) => (
        <div>
          <p className="font-data font-black text-brand-300">#{item.order.reference}</p>
          <p className="font-data mt-1 text-[10px] text-surface-600">{item.id.slice(0, 8)}</p>
        </div>
      ),
    },
    {
      id: 'customer',
      header: 'العميل',
      minWidth: '160px',
      cell: (item) => (
        <div>
          <p className="font-semibold text-surface-200">{item.customer.name || 'عميل غير مسمى'}</p>
          <p dir="ltr" className="font-data mt-1 text-right text-[10px] text-surface-600">{item.customer.maskedPhone || '—'}</p>
        </div>
      ),
    },
    { id: 'status', header: 'الحالة', cell: (item) => <StatusPill status={item.status} />, minWidth: '130px' },
    {
      id: 'quantity',
      header: 'الكمية',
      align: 'center',
      cell: (item) => <span className="font-data font-black text-white">{item.quantities.total}</span>,
    },
    {
      id: 'warehouse',
      header: 'المستودع',
      minWidth: '140px',
      cell: (item) => <span className="text-xs text-surface-400">{item.warehouse?.name || 'لم يُستلم بعد'}</span>,
    },
    {
      id: 'createdAt',
      header: 'تاريخ الفتح',
      minWidth: '150px',
      cell: (item) => <span className="text-[11px] text-surface-500">{formatDate(item.createdAt)}</span>,
    },
  ], []);

  const submitFilters = (event: FormEvent) => {
    event.preventDefault();
    setOrderReference(draftReference.trim());
  };

  const openAction = (next: ReturnAction) => {
    if (!detail) return;
    setAction(next);
    setActionWarehouseId(detail.warehouse?.id ?? '');
    setDispositions(Object.fromEntries(detail.items.map((item) => [item.id, item.disposition ?? 'RESTOCK'])));
    setNote('');
    setMutationError(null);
    setMutationSuccess(null);
    setConfirmOpen(false);
  };

  const requestConfirmation = (event: FormEvent) => {
    event.preventDefault();
    if (action === 'receive' && !actionWarehouseId) {
      setMutationError({ kind: 'unknown', title: 'المستودع مطلوب', message: 'حدد مستودع الاستلام قبل المتابعة.' });
      return;
    }
    setConfirmOpen(true);
  };

  const runMutation = async () => {
    if (!selectedStoreId || !detail || !action || mutating) return;
    const storeAtStart = selectedStoreId;
    setMutating(true);
    setMutationError(null);
    try {
      if (action === 'transit') {
        await returnOperationsApi.markInTransit(storeAtStart, detail.id, note.trim() || undefined);
      } else if (action === 'receive') {
        await returnOperationsApi.receive(storeAtStart, detail.id, {
          warehouseId: actionWarehouseId,
          items: detail.items.map((item) => ({ returnItemId: item.id, quantity: item.quantity })),
          note: note.trim() || undefined,
        });
      } else if (action === 'inspect') {
        await returnOperationsApi.inspect(storeAtStart, detail.id, {
          items: detail.items.map((item) => ({
            returnItemId: item.id,
            disposition: dispositions[item.id] ?? 'RESTOCK',
          })),
          note: note.trim() || undefined,
        });
      } else {
        await returnOperationsApi.close(storeAtStart, detail.id, note.trim() || undefined);
      }
      if (currentStoreRef.current !== storeAtStart) return;
      setMutationSuccess(`${actionCopy[action].confirm} تم بنجاح.`);
      setAction(null);
      setConfirmOpen(false);
      setRefreshKey((current) => current + 1);
    } catch (requestError: unknown) {
      if (currentStoreRef.current === storeAtStart) setMutationError(toSafeApiError(requestError));
    } finally {
      setMutating(false);
    }
  };

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="RETURN CONTROL"
        title="عمليات المرتجعات"
        description="تتبع رحلة المرتجع كحالة مستقلة، ثم استلمه في رصيد غير قابل للبيع وافحص كل بند قبل أي إعادة دمج بالمخزون."
        actions={selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : undefined}
      />

      {storeLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" /> : isPermissionDenied ? <PermissionDeniedState /> : storeError ? (
        <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} />
      ) : !selectedStoreId ? <StoreRequiredState /> : (
        <div className="space-y-4">
          <form onSubmit={submitFilters} className="amos-panel grid gap-3 p-3 lg:grid-cols-[minmax(200px,1fr)_190px_220px_auto_auto]">
            <label className="relative">
              <Search className="pointer-events-none absolute end-3 top-3 h-4 w-4 text-surface-600" />
              <input value={draftReference} onChange={(event) => setDraftReference(event.target.value)} maxLength={80} placeholder="مرجع الطلب" className="amos-field pe-10" />
            </label>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="amos-field">
              <option value="">كل الحالات</option>
              {['REQUESTED', 'IN_TRANSIT', 'RECEIVED', 'INSPECTED', 'CLOSED', 'CANCELLED'].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} className="amos-field">
              <option value="">كل المستودعات</option>
              {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code}</option>)}
            </select>
            <label className="flex h-10 items-center gap-2 border border-surface-800 bg-surface-950 px-3 text-xs text-surface-400">
              <input type="checkbox" checked={inspectionPending} onChange={(event) => setInspectionPending(event.target.checked)} className="accent-brand-500" /> بانتظار الفحص
            </label>
            <button type="submit" className="inline-flex h-10 items-center justify-center gap-2 border border-brand-500 bg-brand-500/10 px-4 text-xs font-black text-brand-200 transition hover:bg-brand-500/20"><SlidersHorizontal className="h-4 w-4" /> تطبيق</button>
          </form>

          {error ? <OperationalErrorState error={error} onRetry={() => setRefreshKey((current) => current + 1)} /> : (
            <DataTable
              data={rows}
              columns={columns}
              rowKey="id"
              isLoading={loading}
              serverPagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              onRowClick={(item) => setDetailId(item.id)}
              emptyState={<EmptyState title="لا توجد مرتجعات مطابقة" description="تظهر الحالات المنظمة فقط؛ لا تُنشئ AMOS تاريخًا اصطناعيًا للشحنات القديمة." icon={<RotateCcw className="h-7 w-7 text-brand-400" />} />}
            />
          )}
        </div>
      )}

      {detailId && (
        <OperationsDrawer title={detail ? `مرتجع #${detail.order.reference}` : 'تفاصيل المرتجع'} subtitle={detail?.customer.name ?? undefined} onClose={() => setDetailId(null)}>
          {detailLoading ? <LoadingState text="جاري تحميل دليل المرتجع…" /> : detailError ? <OperationalErrorState error={detailError} onRetry={() => setRefreshKey((current) => current + 1)} /> : detail ? (
            <div className="space-y-5">
              <ReturnLifecycle status={detail.status} />

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <QuantityTile label="الإجمالي" value={detail.quantities.total} />
                <QuantityTile label="قابل للبيع" value={detail.quantities.sellable} tone="success" />
                <QuantityTile label="تالف" value={detail.quantities.damaged} tone="danger" />
                <QuantityTile label="قيد الفحص" value={detail.quantities.pendingInspection} tone="warning" />
              </div>

              <InlineNotice>حالة المرتجع لا تغيّر الشحنة أو الطلب أو COD. الاستلام لا يزيد المتاح؛ إعادة الدمج تحدث فقط عند اعتماد فحص RESTOCK.</InlineNotice>

              <section className="amos-panel p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black text-white">دليل الحالة</p>
                    <p className="mt-1 text-[11px] text-surface-500">{detail.reason || 'لا يوجد سبب مسجل'}</p>
                  </div>
                  <StatusPill status={detail.status} />
                </div>
                <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                  <DetailRow label="المستودع" value={detail.warehouse ? `${detail.warehouse.name} · ${detail.warehouse.code}` : null} />
                  <DetailRow label="الشحنة" value={detail.shipment?.trackingNumber || detail.shipment?.id} dir="ltr" />
                  <DetailRow label="حالة الشحنة" value={detail.shipment?.state} />
                  <DetailRow label="حالة COD المستقلة" value={detail.cod?.state} />
                </dl>
              </section>

              <section className="amos-panel overflow-hidden">
                <div className="border-b border-surface-800 px-4 py-3"><h3 className="text-xs font-black text-white">بنود المرتجع</h3></div>
                <div className="divide-y divide-surface-800">
                  {detail.items.map((item) => (
                    <article key={item.id} className="grid gap-3 px-4 py-3 sm:grid-cols-[1fr_auto]">
                      <div>
                        <p className="text-xs font-bold text-surface-200">{item.snapshot.productName}{item.snapshot.variantName ? ` · ${item.snapshot.variantName}` : ''}</p>
                        <p className="font-data mt-1 text-[10px] text-surface-600">{item.snapshot.sku || 'بدون SKU'} · من أصل {item.snapshot.orderedQuantity}</p>
                      </div>
                      <div className="flex items-center gap-3"><span className="font-data font-black text-white">{item.quantity}</span><StatusPill status={item.disposition} /></div>
                    </article>
                  ))}
                </div>
              </section>

              <div className="flex flex-wrap gap-2">
                {detail.status === 'REQUESTED' && <ActionButton icon={<Truck className="h-4 w-4" />} onClick={() => openAction('transit')}>في الطريق</ActionButton>}
                {detail.status === 'IN_TRANSIT' && <ActionButton icon={<PackageOpen className="h-4 w-4" />} onClick={() => openAction('receive')}>استلام</ActionButton>}
                {detail.status === 'RECEIVED' && <ActionButton icon={<ClipboardCheck className="h-4 w-4" />} onClick={() => openAction('inspect')}>فحص وتصنيف</ActionButton>}
                {['INSPECTED', 'RESTOCKED', 'DAMAGED'].includes(detail.status) && <ActionButton icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => openAction('close')}>إغلاق</ActionButton>}
              </div>

              {mutationSuccess && <div className="border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200">{mutationSuccess}</div>}
              {mutationError && <div className="border border-red-500/20 bg-red-500/5 px-3 py-2 text-xs text-red-200">{mutationError.message}</div>}

              {action && (
                <form onSubmit={requestConfirmation} className="amos-panel space-y-3 p-4">
                  <div><p className="text-xs font-black text-white">{actionCopy[action].title}</p><p className="mt-1 text-[11px] leading-5 text-surface-500">{actionCopy[action].description}</p></div>
                  {action === 'receive' && (
                    <select value={actionWarehouseId} onChange={(event) => setActionWarehouseId(event.target.value)} className="amos-field" required>
                      <option value="">اختر مستودع الاستلام</option>
                      {warehouses.filter((warehouse) => warehouse.isActive).map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code}</option>)}
                    </select>
                  )}
                  {action === 'inspect' && (
                    <div className="space-y-2">
                      {detail.items.map((item) => (
                        <label key={item.id} className="grid items-center gap-2 border border-surface-800 bg-surface-950/50 p-3 text-xs sm:grid-cols-[1fr_150px]">
                          <span className="text-surface-300">{item.snapshot.productName} · {item.quantity}</span>
                          <select value={dispositions[item.id] ?? 'RESTOCK'} onChange={(event) => setDispositions((current) => ({ ...current, [item.id]: event.target.value as 'RESTOCK' | 'DAMAGED' }))} className="amos-field">
                            <option value="RESTOCK">قابل للبيع</option>
                            <option value="DAMAGED">تالف — غير قابل للبيع</option>
                          </select>
                        </label>
                      ))}
                    </div>
                  )}
                  <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={3} className="amos-field" placeholder="ملاحظة تشغيلية اختيارية" />
                  <div className="flex gap-2"><button type="submit" className="h-10 border border-brand-500 bg-brand-500/10 px-4 text-xs font-black text-brand-200">مراجعة وتأكيد</button><button type="button" onClick={() => setAction(null)} className="h-10 border border-surface-700 px-4 text-xs font-bold text-surface-400">إلغاء</button></div>
                </form>
              )}

              <section className="amos-panel overflow-hidden">
                <div className="border-b border-surface-800 px-4 py-3"><h3 className="text-xs font-black text-white">الخط الزمني الدائم</h3></div>
                {detail.timeline.length ? <div className="divide-y divide-surface-800">{detail.timeline.map((event) => <TimelineRow key={`${event.kind}-${event.id}`} event={event} />)}</div> : <p className="px-4 py-8 text-center text-xs text-surface-600">لا يوجد دليل زمني منظم.</p>}
              </section>
            </div>
          ) : null}
        </OperationsDrawer>
      )}

      <ConfirmDialog
        isOpen={confirmOpen && Boolean(action)}
        title={action ? actionCopy[action].title : 'تأكيد العملية'}
        description={action ? actionCopy[action].description : 'راجع العملية قبل التأكيد.'}
        confirmLabel={action ? actionCopy[action].confirm : 'تأكيد'}
        variant={action === 'inspect' && Object.values(dispositions).some((value) => value === 'DAMAGED') ? 'warning' : 'info'}
        loading={mutating}
        onConfirm={() => void runMutation()}
        onCancel={() => setConfirmOpen(false)}
      />
    </OperationsPage>
  );
}

function ReturnLifecycle({ status }: { status: string }) {
  const stages = [
    { state: 'REQUESTED', label: 'طلب' },
    { state: 'IN_TRANSIT', label: 'في الطريق' },
    { state: 'RECEIVED', label: 'استلام معزول' },
    { state: 'INSPECTED', label: 'فحص' },
    { state: 'CLOSED', label: 'إغلاق' },
  ];
  const normalized = ['RESTOCKED', 'DAMAGED'].includes(status) ? 'INSPECTED' : status;
  const current = stages.findIndex((stage) => stage.state === normalized);
  return (
    <div className="amos-panel grid grid-cols-5 overflow-hidden" aria-label="مراحل المرتجع">
      {stages.map((stage, index) => (
        <div key={stage.state} className={`border-e border-surface-800 px-2 py-3 text-center last:border-e-0 ${index <= current ? 'bg-brand-500/5' : 'bg-surface-950/30'}`}>
          <span className={`mx-auto grid h-6 w-6 place-items-center border text-[10px] font-black ${index <= current ? 'border-brand-500/40 text-brand-300' : 'border-surface-800 text-surface-700'}`}>{index + 1}</span>
          <p className={`mt-2 text-[9px] font-bold ${index <= current ? 'text-surface-300' : 'text-surface-700'}`}>{stage.label}</p>
        </div>
      ))}
    </div>
  );
}

function QuantityTile({ label, value, tone = 'neutral' }: { label: string; value: number; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  const valueTone = tone === 'success' ? 'text-emerald-300' : tone === 'warning' ? 'text-amber-300' : tone === 'danger' ? 'text-red-300' : 'text-white';
  return <div className="amos-panel p-3"><p className="text-[10px] text-surface-600">{label}</p><p className={`font-data mt-2 text-xl font-black ${valueTone}`}>{value}</p></div>;
}

function DetailRow({ label, value, dir }: { label: string; value?: string | null; dir?: 'ltr' | 'rtl' }) {
  return <div><dt className="text-surface-600">{label}</dt><dd dir={dir} className="mt-1 text-surface-200">{value || '—'}</dd></div>;
}

function ActionButton({ children, icon, onClick }: { children: string; icon: React.ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="inline-flex h-9 items-center gap-2 border border-surface-700 bg-surface-900 px-3 text-xs font-bold text-surface-300 transition hover:border-brand-500/40 hover:text-white">{icon}{children}</button>;
}

function TimelineRow({ event }: { event: ReturnOperationsDetail['timeline'][number] }) {
  const inventory = event.kind === 'INVENTORY';
  return (
    <div className="grid gap-2 px-4 py-3 text-xs sm:grid-cols-[110px_1fr_auto]">
      <span className={`inline-flex w-fit items-center gap-1.5 ${inventory ? 'text-amber-300' : 'text-brand-300'}`}>{inventory ? <ShieldAlert className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}{inventory ? 'مخزون' : 'حالة'}</span>
      <div><p className="font-data text-surface-300">{event.newState || event.eventType}</p><p className="mt-1 text-[10px] text-surface-600">{event.reason || (event.previousState ? `${event.previousState} → ${event.newState}` : event.eventType)}</p></div>
      <div className="text-left"><p className="font-data font-black text-surface-300">{event.quantity ? `+${event.quantity}` : ''}</p><p className="mt-1 whitespace-nowrap text-[10px] text-surface-600">{formatDate(event.occurredAt)}</p></div>
    </div>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short' });
}
