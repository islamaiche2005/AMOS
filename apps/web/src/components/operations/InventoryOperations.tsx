'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, Boxes, PackagePlus, Search, SlidersHorizontal, Warehouse } from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import {
  InventoryOperationsItem,
  InventoryOperationsMovement,
  InventoryWarehouseSummary,
  inventoryOperationsApi,
} from '@/lib/api/inventory';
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

type StockAction = 'receive' | 'adjust' | 'transfer';

const actionCopy: Record<StockAction, { title: string; confirm: string }> = {
  receive: { title: 'استلام مخزون', confirm: 'تأكيد الاستلام' },
  adjust: { title: 'تعديل الرصيد', confirm: 'تأكيد التعديل' },
  transfer: { title: 'نقل بين المستودعات', confirm: 'تأكيد النقل' },
};

export function InventoryOperations() {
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

  const [loadedRows, setRows] = useState<InventoryOperationsItem[]>([]);
  const [listStoreId, setListStoreId] = useState<string | null>(null);
  const [warehouses, setWarehouses] = useState<InventoryWarehouseSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [loadedDetail, setDetail] = useState<InventoryOperationsItem | null>(null);
  const [detailStoreId, setDetailStoreId] = useState<string | null>(null);
  const [movements, setMovements] = useState<InventoryOperationsMovement[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<SafeApiError | null>(null);

  const [action, setAction] = useState<StockAction | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState<'CYCLE_COUNT' | 'SHRINKAGE' | 'FOUND' | 'EXPIRED'>('CYCLE_COUNT');
  const [destinationWarehouseId, setDestinationWarehouseId] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [mutationError, setMutationError] = useState<SafeApiError | null>(null);
  const [mutationSuccess, setMutationSuccess] = useState<string | null>(null);

  const rows = listStoreId === selectedStoreId ? loadedRows : [];
  const detail = detailStoreId === selectedStoreId ? loadedDetail : null;

  useEffect(() => setPage(1), [search, selectedStoreId, status, warehouseId]);

  useEffect(() => {
    setRows([]);
    setListStoreId(null);
    setWarehouses([]);
    setPage(1);
    setTotalPages(1);
    setWarehouseId('');
    setDetailId(null);
    setDetail(null);
    setDetailStoreId(null);
    setMovements([]);
    setAction(null);
    setConfirmOpen(false);
    setMutationError(null);
    setMutationSuccess(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    let active = true;
    inventoryOperationsApi.warehouses(selectedStoreId, { page: 1, limit: 100 })
      .then((response) => { if (active) setWarehouses(response.items ?? []); })
      .catch(() => { if (active) setWarehouses([]); });
    return () => { active = false; };
  }, [refreshKey, selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    let active = true;
    const requestedStoreId = selectedStoreId;
    setLoading(true);
    setError(null);
    inventoryOperationsApi.list(requestedStoreId, {
      page,
      limit: 20,
      search: search || undefined,
      warehouseId: warehouseId || undefined,
      status: status || undefined,
    })
      .then((response) => {
        if (!active || currentStoreRef.current !== requestedStoreId) return;
        setRows(response.items ?? []);
        setListStoreId(requestedStoreId);
        setTotalPages(Math.max(response.meta?.totalPages ?? 1, 1));
      })
      .catch((requestError: unknown) => { if (active) setError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, refreshKey, search, selectedStoreId, status, warehouseId]);

  useEffect(() => {
    if (!selectedStoreId || !detailId) return;
    let active = true;
    const requestedStoreId = selectedStoreId;
    setDetail(null);
    setDetailStoreId(null);
    setMovements([]);
    setDetailLoading(true);
    setDetailError(null);
    Promise.all([
      inventoryOperationsApi.detail(requestedStoreId, detailId),
      inventoryOperationsApi.movements(requestedStoreId, detailId, { page: 1, limit: 20 }),
    ])
      .then(([detailResponse, movementResponse]) => {
        if (!active || currentStoreRef.current !== requestedStoreId) return;
        setDetail(detailResponse);
        setMovements(movementResponse.items ?? []);
        setDetailStoreId(requestedStoreId);
      })
      .catch((requestError: unknown) => { if (active) setDetailError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [detailId, refreshKey, selectedStoreId]);

  const columns = useMemo<ColumnDef<InventoryOperationsItem>[]>(() => [
    {
      id: 'product', header: 'المنتج / المتغير', minWidth: '220px',
      cell: (item) => <div><p className="font-bold text-white">{item.product.name}</p><p className="font-data mt-1 text-[10px] text-surface-500">{item.variant.name || 'متغير افتراضي'} · {item.variant.sku || 'بدون SKU'}</p></div>,
    },
    {
      id: 'warehouse', header: 'المستودع', minWidth: '140px',
      cell: (item) => <div><p className="font-semibold text-surface-200">{item.warehouse.name}</p><p className="font-data mt-1 text-[10px] text-surface-600">{item.warehouse.code}</p></div>,
    },
    { id: 'onHand', header: 'فعلي', cell: (item) => <StockNumber value={item.stock.onHand} />, align: 'center' },
    { id: 'reserved', header: 'محجوز', cell: (item) => <StockNumber value={item.stock.reserved} muted />, align: 'center' },
    { id: 'available', header: 'متاح', cell: (item) => <StockNumber value={item.stock.available} emphasis />, align: 'center' },
    { id: 'picked', header: 'ملتقط / معبأ', cell: (item) => <span className="font-data whitespace-nowrap text-xs text-surface-300">{item.stock.picked} / {item.stock.packed}</span>, align: 'center', minWidth: '110px' },
    { id: 'damaged', header: 'تالف', cell: (item) => <StockNumber value={item.stock.damaged} alert={item.stock.damaged > 0} />, align: 'center' },
    { id: 'status', header: 'الحالة', cell: (item) => <StatusPill status={item.status} />, minWidth: '120px' },
  ], []);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(draftSearch.trim());
  };

  const openAction = (next: StockAction) => {
    setAction(next);
    setQuantity(next === 'adjust' ? '0' : '1');
    setReason('CYCLE_COUNT');
    setDestinationWarehouseId('');
    setReference('');
    setNote('');
    setMutationError(null);
    setMutationSuccess(null);
  };

  const requestConfirmation = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(quantity);
    if (!Number.isSafeInteger(parsed) || (action === 'adjust' ? parsed === 0 : parsed <= 0)) {
      setMutationError({ kind: 'unknown', title: 'كمية غير صالحة', message: action === 'adjust' ? 'أدخل فرقًا صحيحًا غير صفري.' : 'أدخل كمية صحيحة موجبة.' });
      return;
    }
    if (action === 'transfer' && !destinationWarehouseId) {
      setMutationError({ kind: 'unknown', title: 'المستودع مطلوب', message: 'حدد مستودع الوجهة قبل المتابعة.' });
      return;
    }
    setConfirmOpen(true);
  };

  const runMutation = async () => {
    if (!selectedStoreId || !detail || !action || mutating) return;
    const storeAtStart = selectedStoreId;
    const parsedQuantity = Number(quantity);
    setMutating(true);
    setMutationError(null);
    try {
      if (action === 'receive') {
        await inventoryOperationsApi.receive(storeAtStart, {
          warehouseId: detail.warehouse.id,
          productVariantId: detail.variant.id,
          quantity: parsedQuantity,
          reference: reference.trim() || undefined,
          note: note.trim() || undefined,
        });
      } else if (action === 'adjust') {
        await inventoryOperationsApi.adjust(storeAtStart, detail.id, {
          quantityChange: parsedQuantity,
          reason,
          note: note.trim() || undefined,
        });
      } else {
        await inventoryOperationsApi.transfer(storeAtStart, {
          sourceWarehouseId: detail.warehouse.id,
          destinationWarehouseId,
          productVariantId: detail.variant.id,
          quantity: parsedQuantity,
          reference: reference.trim() || undefined,
          note: note.trim() || undefined,
        });
      }
      if (currentStoreRef.current !== storeAtStart) return;
      setMutationSuccess(actionCopy[action].confirm.replace('تأكيد ', '') + ' تم بنجاح.');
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
        eyebrow="تشغيل المستودعات"
        title="المخزون"
        description="رصيد موحد حسب المتجر والمستودع، مع الحجز والحركة التشغيلية دون خلط المخزون التالف أو المرتجع قيد الفحص بالمخزون المتاح."
        actions={selectedStore ? (
          <div className="flex flex-wrap items-center gap-2">
            <ScopeChip>{selectedStore.name}</ScopeChip>
            <Link href="/dashboard/warehouses" className="amos-button-secondary h-9 px-3 text-xs">
              <Warehouse className="h-4 w-4" /> إدارة المستودعات
            </Link>
          </div>
        ) : undefined}
      />

      {storeLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" /> : isPermissionDenied ? <PermissionDeniedState /> : storeError ? (
        <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} />
      ) : !selectedStoreId ? <StoreRequiredState /> : (
        <div className="space-y-4">
          <form onSubmit={submitSearch} className="amos-panel grid gap-3 p-3 md:grid-cols-[minmax(220px,1fr)_220px_180px_auto]">
            <label className="relative">
              <Search className="pointer-events-none absolute end-3 top-3 h-4 w-4 text-surface-600" />
              <input value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} maxLength={100} placeholder="ابحث بالمنتج أو المتغير أو SKU" className="amos-field pe-10" />
            </label>
            <select value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} className="amos-field">
              <option value="">كل المستودعات</option>
              {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code}</option>)}
            </select>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="amos-field">
              <option value="">كل الحالات</option>
              <option value="HEALTHY">رصيد سليم</option>
              <option value="LOW_STOCK">مخزون منخفض</option>
              <option value="OUT_OF_STOCK">نفد المخزون</option>
            </select>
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
              emptyState={<EmptyState title="لا يوجد مخزون مطابق" description="غيّر الفلاتر أو استلم مخزونًا من مسار المنتج والمستودع المعتمد." icon={<Boxes className="h-7 w-7 text-brand-400" />} />}
            />
          )}
        </div>
      )}

      {detailId && (
        <OperationsDrawer title={detail ? detail.product.name : 'تفاصيل المخزون'} subtitle={detail ? `${detail.variant.name || 'متغير افتراضي'} · ${detail.warehouse.name}` : undefined} onClose={() => setDetailId(null)}>
          {detailLoading ? <LoadingState text="جاري تحميل رصيد المخزون…" /> : detailError ? <OperationalErrorState error={detailError} onRetry={() => setRefreshKey((current) => current + 1)} /> : detail ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <BalanceTile label="فعلي قابل للبيع" value={detail.stock.onHand} />
                <BalanceTile label="محجوز" value={detail.stock.reserved} />
                <BalanceTile label="متاح" value={detail.stock.available} tone="success" />
                <BalanceTile label="تالف" value={detail.stock.damaged} tone={detail.stock.damaged ? 'danger' : 'neutral'} />
                <BalanceTile label="ملتقط" value={detail.stock.picked} />
                <BalanceTile label="معبأ" value={detail.stock.packed} />
                <BalanceTile label="نقص التجهيز" value={detail.stock.shortage} tone={detail.stock.shortage ? 'danger' : 'neutral'} />
                <BalanceTile label="مرتجع قيد الفحص" value={detail.stock.returnedInspectionPending} tone="warning" />
              </div>

              <InlineNotice tone="neutral">المتاح = الفعلي − المحجوز − المخصص. التالف والمرتجع قيد الفحص لا يدخلان تلقائيًا في الرصيد القابل للبيع.</InlineNotice>

              <div className="flex flex-wrap gap-2">
                <ActionButton icon={<PackagePlus className="h-4 w-4" />} onClick={() => openAction('receive')}>استلام</ActionButton>
                <ActionButton icon={<SlidersHorizontal className="h-4 w-4" />} onClick={() => openAction('adjust')}>تعديل</ActionButton>
                <ActionButton icon={<ArrowLeftRight className="h-4 w-4" />} onClick={() => openAction('transfer')}>نقل</ActionButton>
              </div>

              {mutationSuccess && <div className="border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200">{mutationSuccess}</div>}
              {mutationError && <div className="border border-red-500/20 bg-red-500/5 px-3 py-2 text-xs text-red-200">{mutationError.message}</div>}

              {action && (
                <form onSubmit={requestConfirmation} className="amos-panel space-y-3 p-4">
                  <div><p className="text-xs font-black text-white">{actionCopy[action].title}</p><p className="mt-1 text-[11px] text-surface-500">كل تغيير يُسجل كحركة مرتبطة بالمستخدم والمستودع.</p></div>
                  {action === 'transfer' && (
                    <select value={destinationWarehouseId} onChange={(event) => setDestinationWarehouseId(event.target.value)} className="amos-field" required>
                      <option value="">اختر مستودع الوجهة</option>
                      {warehouses.filter((warehouse) => warehouse.id !== detail.warehouse.id && warehouse.isActive).map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code}</option>)}
                    </select>
                  )}
                  <input type="number" step={1} min={action === 'adjust' ? undefined : 1} value={quantity} onChange={(event) => setQuantity(event.target.value)} className="amos-field" placeholder={action === 'adjust' ? 'فرق الكمية، مثل 5 أو -2' : 'الكمية'} required />
                  {action === 'adjust' && (
                    <select value={reason} onChange={(event) => setReason(event.target.value as typeof reason)} className="amos-field">
                      <option value="CYCLE_COUNT">جرد دوري</option><option value="FOUND">مخزون موجود</option><option value="SHRINKAGE">فقد / عجز</option><option value="EXPIRED">منتهي الصلاحية</option>
                    </select>
                  )}
                  {action !== 'adjust' && <input value={reference} onChange={(event) => setReference(event.target.value)} maxLength={120} className="amos-field" placeholder="مرجع اختياري" />}
                  <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={3} className="amos-field" placeholder="ملاحظة تشغيلية اختيارية" />
                  <div className="flex gap-2"><button type="submit" className="h-10 border border-brand-500 bg-brand-500/10 px-4 text-xs font-black text-brand-200">مراجعة وتأكيد</button><button type="button" onClick={() => setAction(null)} className="h-10 border border-surface-700 px-4 text-xs font-bold text-surface-400">إلغاء</button></div>
                </form>
              )}

              <section className="amos-panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-surface-800 px-4 py-3"><h3 className="text-xs font-black text-white">حركات المخزون</h3><span className="text-[10px] text-surface-600">آخر 20 حركة</span></div>
                {movements.length ? <div className="divide-y divide-surface-800">{movements.map((movement) => <MovementRow key={movement.id} movement={movement} />)}</div> : <p className="px-4 py-8 text-center text-xs text-surface-600">لا توجد حركة مسجلة لهذا الرصيد.</p>}
              </section>

              <section className="amos-panel overflow-hidden">
                <div className="border-b border-surface-800 px-4 py-3"><h3 className="text-xs font-black text-white">الحجوزات النشطة</h3></div>
                {detail.reservations.items?.length ? <div className="divide-y divide-surface-800">{detail.reservations.items.map((reservation) => <div key={reservation.id} className="grid grid-cols-[1fr_auto] gap-3 px-4 py-3 text-xs"><div><p className="font-data text-surface-300">{reservation.referenceType} · {reservation.referenceId}</p><p className="mt-1 text-[10px] text-surface-600">{new Date(reservation.createdAt).toLocaleString('ar-DZ')}</p></div><span className="font-data font-black text-amber-300">{reservation.quantity}</span></div>)}</div> : <p className="px-4 py-8 text-center text-xs text-surface-600">لا توجد حجوزات نشطة.</p>}
              </section>
            </div>
          ) : null}
        </OperationsDrawer>
      )}

      <ConfirmDialog
        isOpen={confirmOpen && Boolean(action)}
        title={action ? actionCopy[action].title : 'تأكيد العملية'}
        description="سيغيّر هذا الإجراء الرصيد الفعلي ويضيف دليل حركة دائمًا. راجع الكمية والمستودع قبل التأكيد."
        confirmLabel={action ? actionCopy[action].confirm : 'تأكيد'}
        loading={mutating}
        variant={action === 'adjust' && Number(quantity) < 0 ? 'warning' : 'info'}
        onConfirm={() => void runMutation()}
        onCancel={() => setConfirmOpen(false)}
      />
    </OperationsPage>
  );
}

function StockNumber({ value, muted, emphasis, alert }: { value: number; muted?: boolean; emphasis?: boolean; alert?: boolean }) {
  const tone = alert ? 'text-red-300' : emphasis ? 'text-emerald-300' : muted ? 'text-surface-500' : 'text-surface-200';
  return <span className={`font-data font-black ${tone}`}>{value}</span>;
}

function BalanceTile({ label, value, tone = 'neutral' }: { label: string; value: number; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  const valueTone = tone === 'success' ? 'text-emerald-300' : tone === 'warning' ? 'text-amber-300' : tone === 'danger' ? 'text-red-300' : 'text-white';
  return <div className="amos-panel p-3"><p className="text-[10px] text-surface-600">{label}</p><p className={`font-data mt-2 text-xl font-black ${valueTone}`}>{value}</p></div>;
}

function ActionButton({ children, icon, onClick }: { children: string; icon: React.ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="inline-flex h-9 items-center gap-2 border border-surface-700 bg-surface-900 px-3 text-xs font-bold text-surface-300 transition hover:border-brand-500/40 hover:text-white">{icon}{children}</button>;
}

function MovementRow({ movement }: { movement: InventoryOperationsMovement }) {
  const positive = movement.quantity > 0;
  return <div className="grid gap-2 px-4 py-3 text-xs sm:grid-cols-[130px_1fr_80px]"><div><p className="font-data text-surface-300">{movement.type}</p><p className="mt-1 text-[10px] text-surface-600">{new Date(movement.timestamp).toLocaleString('ar-DZ')}</p></div><div><p className="text-surface-400">{movement.reason || movement.referenceType}</p><p className="font-data mt-1 text-[10px] text-surface-600">{movement.quantityBefore} → {movement.quantityAfter}{movement.actorName ? ` · ${movement.actorName}` : ''}</p></div><span className={`font-data text-left font-black ${positive ? 'text-emerald-300' : movement.quantity < 0 ? 'text-red-300' : 'text-surface-400'}`}>{positive ? '+' : ''}{movement.quantity}</span></div>;
}
