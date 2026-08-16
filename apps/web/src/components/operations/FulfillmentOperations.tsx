'use client';

import { Dispatch, FormEvent, ReactNode, SetStateAction, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageCheck, Search } from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { fulfillmentCenterApi, shipmentOperationsApi } from '@/lib/api/operations';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import {
  EligibleCourierAccount,
  FulfillmentWorkItem,
  ShipmentHandoffResult,
} from '@/types/operations';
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

const nextFulfillmentStates: Record<string, string[]> = {
  UNALLOCATED: ['RESERVED', 'CANCELLED'],
  RESERVED: ['PICKING', 'CANCELLED'],
  PICKING: ['PACKED', 'CANCELLED'],
  PACKED: ['READY', 'CANCELLED'],
  READY: ['RELEASED', 'CANCELLED'],
};

type FulfillmentMutation = 'initialize' | 'pick' | 'pack' | 'shortage' | 'transition' | 'handoff';

export function FulfillmentOperations() {
  const { selectedStore, selectedStoreId, isLoading: isStoreLoading, isPermissionDenied, error: storeError, retry: retryStores } = useStoreContext();
  const currentStoreRef = useRef<string | null>(selectedStoreId);
  currentStoreRef.current = selectedStoreId;
  const [loadedItems, setItems] = useState<FulfillmentWorkItem[]>([]);
  const [listStoreId, setListStoreId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [state, setState] = useState('');
  const [shortage, setShortage] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [loadedDetail, setDetail] = useState<FulfillmentWorkItem | null>(null);
  const [detailStoreId, setDetailStoreId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<SafeApiError | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [packed, setPacked] = useState<Record<string, string>>({});
  const [shortageOrderItemId, setShortageOrderItemId] = useState('');
  const [shortageQuantity, setShortageQuantity] = useState('0');
  const [shortageReason, setShortageReason] = useState('');
  const [shortageNote, setShortageNote] = useState('');
  const [transitionTo, setTransitionTo] = useState('');
  const [mutation, setMutation] = useState<FulfillmentMutation | null>(null);
  const [mutationError, setMutationError] = useState<SafeApiError | null>(null);
  const [mutationSuccess, setMutationSuccess] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<'initialize' | 'transition' | 'handoff' | null>(null);
  const [courierAccounts, setCourierAccounts] = useState<EligibleCourierAccount[]>([]);
  const [courierAccountId, setCourierAccountId] = useState('');
  const [courierAccountsLoading, setCourierAccountsLoading] = useState(false);
  const [courierAccountsError, setCourierAccountsError] = useState<SafeApiError | null>(null);
  const [handoffResult, setHandoffResult] = useState<ShipmentHandoffResult | null>(null);
  const items = listStoreId === selectedStoreId ? loadedItems : [];
  const detail = detailStoreId === selectedStoreId ? loadedDetail : null;

  useEffect(() => setPage(1), [search, selectedStoreId, shortage, state]);

  useEffect(() => {
    setItems([]);
    setListStoreId(null);
    setTotalPages(1);
    setDetailId(null);
    setDetail(null);
    setDetailStoreId(null);
    setDetailError(null);
    setPicked({});
    setPacked({});
    setShortageOrderItemId('');
    setMutation(null);
    setMutationError(null);
    setMutationSuccess(null);
    setPendingConfirm(null);
    setCourierAccounts([]);
    setCourierAccountId('');
    setCourierAccountsError(null);
    setHandoffResult(null);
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
        setListStoreId(selectedStoreId);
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
    setDetailStoreId(null);
    setCourierAccounts([]);
    setCourierAccountId('');
    setHandoffResult(null);
    setDetailLoading(true);
    setDetailError(null);
    fulfillmentCenterApi.detail(selectedStoreId, detailId)
      .then((response) => {
        if (!active) return;
        setDetail(response);
        setDetailStoreId(selectedStoreId);
      })
      .catch((requestError: unknown) => { if (active) setDetailError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [detailId, detailRefreshKey, selectedStoreId]);

  useEffect(() => {
    if (!detail) return;
    setPicked(Object.fromEntries(detail.items.map((line) => [line.orderItemId, String(line.pickedQuantity)])));
    setPacked(Object.fromEntries(detail.items.map((line) => [line.orderItemId, String(line.packedQuantity)])));
    setShortageOrderItemId((current) => current && detail.items.some((line) => line.orderItemId === current) ? current : detail.items[0]?.orderItemId ?? '');
    const transitions = nextFulfillmentStates[detail.order.fulfillmentState] ?? [];
    setTransitionTo(transitions[0] ?? '');
  }, [detail]);

  useEffect(() => {
    const line = detail?.items.find((item) => item.orderItemId === shortageOrderItemId);
    if (!line) return;
    setShortageQuantity(String(line.shortageQuantity));
    setShortageReason(line.shortageReason ?? '');
    setShortageNote(line.operationalNote ?? '');
  }, [detail, shortageOrderItemId]);

  useEffect(() => {
    if (!selectedStoreId || !detail?.warehouse?.id || !detail.operational.readyForShipment) {
      setCourierAccounts([]);
      setCourierAccountId('');
      setCourierAccountsError(null);
      return;
    }
    let active = true;
    setCourierAccountsLoading(true);
    setCourierAccountsError(null);
    shipmentOperationsApi.eligibleAccounts(selectedStoreId, detail.warehouse.id)
      .then((accounts) => {
        if (!active) return;
        setCourierAccounts(accounts);
        setCourierAccountId((current) => accounts.some((account) => account.id === current) ? current : accounts[0]?.id ?? '');
      })
      .catch((requestError: unknown) => {
        if (active) {
          setCourierAccounts([]);
          setCourierAccountId('');
          setCourierAccountsError(toSafeApiError(requestError));
        }
      })
      .finally(() => { if (active) setCourierAccountsLoading(false); });
    return () => { active = false; };
  }, [detail?.operational.readyForShipment, detail?.warehouse?.id, selectedStoreId]);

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

  const clientError = (message: string) => {
    setMutationError({ kind: 'unknown', title: 'بيانات غير صالحة', message });
    setMutationSuccess(null);
  };

  const runMutation = async (
    kind: FulfillmentMutation,
    success: string,
    operation: (storeId: string, orderId: string) => Promise<unknown>,
  ) => {
    if (!selectedStoreId || !detailId || mutation) return false;
    const storeAtStart = selectedStoreId;
    const orderAtStart = detailId;
    setMutation(kind);
    setMutationError(null);
    setMutationSuccess(null);
    try {
      await operation(storeAtStart, orderAtStart);
      if (currentStoreRef.current !== storeAtStart) return false;
      setMutationSuccess(success);
      setRefreshKey((current) => current + 1);
      setDetailRefreshKey((current) => current + 1);
      return true;
    } catch (requestError: unknown) {
      if (currentStoreRef.current === storeAtStart) setMutationError(toSafeApiError(requestError));
      return false;
    } finally {
      if (currentStoreRef.current === storeAtStart) setMutation(null);
    }
  };

  const quantityInputs = (values: Record<string, string>, mode: 'pick' | 'pack') => {
    if (!detail) return null;
    const result: Array<{ orderItemId: string; quantity: number }> = [];
    for (const line of detail.items) {
      const quantity = Number(values[line.orderItemId]);
      const maximum = mode === 'pick'
        ? Math.min(line.orderedQuantity, line.reservedQuantity)
        : line.pickedQuantity;
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > maximum) {
        clientError(mode === 'pick' ? 'الكمية الملتقطة يجب أن تكون عددًا صحيحًا ضمن الكمية المحجوزة.' : 'الكمية المعبأة يجب أن تكون عددًا صحيحًا ولا تتجاوز الكمية الملتقطة.');
        return null;
      }
      result.push({ orderItemId: line.orderItemId, quantity });
    }
    return result;
  };

  const submitPick = (event: FormEvent) => {
    event.preventDefault();
    const payload = quantityInputs(picked, 'pick');
    if (!payload) return;
    void runMutation('pick', 'تم حفظ الكميات الملتقطة.', (storeId, orderId) => fulfillmentCenterApi.pick(storeId, orderId, payload));
  };

  const submitPack = (event: FormEvent) => {
    event.preventDefault();
    const payload = quantityInputs(packed, 'pack');
    if (!payload) return;
    void runMutation('pack', 'تم حفظ الكميات المعبأة.', (storeId, orderId) => fulfillmentCenterApi.pack(storeId, orderId, payload));
  };

  const submitShortage = (event: FormEvent) => {
    event.preventDefault();
    const line = detail?.items.find((item) => item.orderItemId === shortageOrderItemId);
    const quantity = Number(shortageQuantity);
    if (!line || !Number.isInteger(quantity) || quantity < 0 || quantity > line.orderedQuantity) {
      clientError('كمية النقص يجب أن تكون عددًا صحيحًا ضمن الكمية المطلوبة.');
      return;
    }
    if (quantity > 0 && !shortageReason.trim()) {
      clientError('سبب النقص مطلوب عندما تكون كمية النقص أكبر من صفر.');
      return;
    }
    void runMutation('shortage', 'تم تحديث النقص التشغيلي.', (storeId, orderId) => fulfillmentCenterApi.shortage(storeId, orderId, {
      orderItemId: line.orderItemId,
      shortageQuantity: quantity,
      shortageReason: shortageReason.trim() || undefined,
      operationalNote: shortageNote.trim() || undefined,
    }));
  };

  const confirmPendingAction = async () => {
    if (pendingConfirm === 'initialize') {
      await runMutation('initialize', 'تم تهيئة بنود التجهيز من أدلة الحجز الحالية.', (storeId, orderId) => fulfillmentCenterApi.initialize(storeId, orderId));
    } else if (pendingConfirm === 'transition' && transitionTo) {
      await runMutation('transition', 'تم تطبيق انتقال التجهيز القانوني.', (storeId, orderId) => fulfillmentCenterApi.transition(storeId, orderId, transitionTo));
    } else if (pendingConfirm === 'handoff' && courierAccountId && selectedStoreId && detailId) {
      const storeAtStart = selectedStoreId;
      setMutation('handoff');
      setMutationError(null);
      setMutationSuccess(null);
      try {
        const result = await shipmentOperationsApi.handoff(storeAtStart, detailId, courierAccountId);
        if (currentStoreRef.current === storeAtStart) {
          setHandoffResult(result);
          setMutationSuccess(result.reused ? 'تم استرجاع نتيجة التسليم السابقة دون إرسال مكرر.' : 'تم تسليم الشحنة إلى محول شركة التوصيل بنجاح.');
          setRefreshKey((current) => current + 1);
          setDetailRefreshKey((current) => current + 1);
        }
      } catch (requestError: unknown) {
        if (currentStoreRef.current === storeAtStart) setMutationError(toSafeApiError(requestError));
      } finally {
        if (currentStoreRef.current === storeAtStart) setMutation(null);
      }
    }
    setPendingConfirm(null);
  };

  return (
    <OperationsPage>
      <OperationsHeader eyebrow="FULFILLMENT FLOOR" title="المخزون والتجهيز" description="طابور وإجراءات تشغيلية حقيقية؛ المخزون والحجوزات والانتقالات تبقى تحت سلطة خدمات الخادم." actions={selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : undefined} />

      {isStoreLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" /> : isPermissionDenied ? <PermissionDeniedState /> : storeError ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} /> : !selectedStoreId ? <StoreRequiredState /> : (
        <>
          <InlineNotice tone="neutral">كل كمية في هذه الواجهة مطلقة وليست زيادة. الخادم يرفض الالتقاط فوق الحجز والتعبئة فوق الالتقاط وأي انتقال غير قانوني.</InlineNotice>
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
        <OperationsDrawer title={detail ? `الطلب #${detail.order.reference}` : 'تفاصيل التجهيز'} subtitle="كميات مطلقة وإجراءات محكومة بالخادم" onClose={() => setDetailId(null)}>
          {detailLoading && !detail ? <LoadingState text="جاري تحميل التفاصيل…" /> : detailError ? <OperationalErrorState error={detailError} onRetry={() => setDetailRefreshKey((current) => current + 1)} /> : detail ? (
            <div className="space-y-5">
              <FulfillmentDetail item={detail} />
              <FulfillmentActions
                item={detail}
                picked={picked}
                setPicked={setPicked}
                packed={packed}
                setPacked={setPacked}
                shortageOrderItemId={shortageOrderItemId}
                setShortageOrderItemId={setShortageOrderItemId}
                shortageQuantity={shortageQuantity}
                setShortageQuantity={setShortageQuantity}
                shortageReason={shortageReason}
                setShortageReason={setShortageReason}
                shortageNote={shortageNote}
                setShortageNote={setShortageNote}
                transitionTo={transitionTo}
                setTransitionTo={setTransitionTo}
                mutation={mutation}
                mutationError={mutationError}
                mutationSuccess={mutationSuccess}
                onInitialize={() => setPendingConfirm('initialize')}
                onPick={submitPick}
                onPack={submitPack}
                onShortage={submitShortage}
                onTransition={() => setPendingConfirm('transition')}
                courierAccounts={courierAccounts}
                courierAccountId={courierAccountId}
                setCourierAccountId={setCourierAccountId}
                courierAccountsLoading={courierAccountsLoading}
                courierAccountsError={courierAccountsError}
                handoffResult={handoffResult}
                onHandoff={() => setPendingConfirm('handoff')}
              />
            </div>
          ) : null}
        </OperationsDrawer>
      )}

      <ConfirmDialog
        isOpen={pendingConfirm !== null}
        title={pendingConfirm === 'initialize' ? 'تأكيد تهيئة التجهيز' : pendingConfirm === 'handoff' ? 'تأكيد تسليم الشحنة' : 'تأكيد انتقال حالة التجهيز'}
        description={pendingConfirm === 'initialize' ? 'سيطابق الخادم بنود الطلب مع أدلة المخزون والحجز الحالية، وسيفشل مغلقًا عند غياب الدليل.' : pendingConfirm === 'handoff' ? 'سيستخدم الخادم الحساب المحدد صراحةً ويرسل طلبًا موحدًا دون كشف بيانات الاعتماد.' : `سيطلب من الخادم نقل حالة التجهيز إلى ${transitionTo}.`}
        confirmLabel="متابعة"
        loading={mutation !== null}
        onConfirm={() => void confirmPendingAction()}
        onCancel={() => setPendingConfirm(null)}
      />
    </OperationsPage>
  );
}

function FulfillmentActions(props: {
  item: FulfillmentWorkItem;
  picked: Record<string, string>;
  setPicked: Dispatch<SetStateAction<Record<string, string>>>;
  packed: Record<string, string>;
  setPacked: Dispatch<SetStateAction<Record<string, string>>>;
  shortageOrderItemId: string;
  setShortageOrderItemId: (value: string) => void;
  shortageQuantity: string;
  setShortageQuantity: (value: string) => void;
  shortageReason: string;
  setShortageReason: (value: string) => void;
  shortageNote: string;
  setShortageNote: (value: string) => void;
  transitionTo: string;
  setTransitionTo: (value: string) => void;
  mutation: FulfillmentMutation | null;
  mutationError: SafeApiError | null;
  mutationSuccess: string | null;
  onInitialize: () => void;
  onPick: (event: FormEvent) => void;
  onPack: (event: FormEvent) => void;
  onShortage: (event: FormEvent) => void;
  onTransition: () => void;
  courierAccounts: EligibleCourierAccount[];
  courierAccountId: string;
  setCourierAccountId: (value: string) => void;
  courierAccountsLoading: boolean;
  courierAccountsError: SafeApiError | null;
  handoffResult: ShipmentHandoffResult | null;
  onHandoff: () => void;
}) {
  const disabled = props.mutation !== null;
  const state = props.item.order.fulfillmentState;
  const transitions = nextFulfillmentStates[state] ?? [];
  const canChangeShortage = !['READY', 'RELEASED', 'CANCELLED'].includes(state);
  return (
    <section className="space-y-4 border-t border-surface-800 pt-5">
      <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-400">SAFE ACTIONS</p><h3 className="mt-1 text-sm font-black text-white">إجراءات التجهيز</h3></div>
      {props.mutationSuccess && <ActionNotice tone="success">{props.mutationSuccess}</ActionNotice>}
      {props.mutationError && <ActionNotice tone="error">{props.mutationError.message}</ActionNotice>}

      {!props.item.operational.initialized && (
        <div className="amos-panel p-4">
          <p className="text-xs text-surface-400">يجب تهيئة البنود من دليل الحجز قبل الالتقاط أو الانتقال التشغيلي.</p>
          <ActionButton onClick={props.onInitialize} disabled={disabled} loading={props.mutation === 'initialize'} className="mt-3">تهيئة البنود</ActionButton>
        </div>
      )}

      {props.item.operational.initialized && state === 'PICKING' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <QuantityForm title="الكميات الملتقطة" item={props.item} values={props.picked} setValues={props.setPicked} maximum="reserved" onSubmit={props.onPick} disabled={disabled} loading={props.mutation === 'pick'} submitLabel="حفظ الالتقاط" />
          <QuantityForm title="الكميات المعبأة" item={props.item} values={props.packed} setValues={props.setPacked} maximum="picked" onSubmit={props.onPack} disabled={disabled} loading={props.mutation === 'pack'} submitLabel="حفظ التعبئة" />
        </div>
      )}

      {props.item.operational.initialized && canChangeShortage && (
        <form onSubmit={props.onShortage} className="amos-panel space-y-3 p-4">
          <label className="text-xs font-bold text-surface-300">تقرير أو تحديث النقص</label>
          <select value={props.shortageOrderItemId} onChange={(event) => props.setShortageOrderItemId(event.target.value)} className="amos-field w-full" disabled={disabled}>
            {props.item.items.map((line) => <option key={line.orderItemId} value={line.orderItemId}>{line.productName}{line.variantName ? ` — ${line.variantName}` : ''}</option>)}
          </select>
          <input type="number" min={0} step={1} value={props.shortageQuantity} onChange={(event) => props.setShortageQuantity(event.target.value)} className="amos-field w-full" disabled={disabled} />
          <input value={props.shortageReason} onChange={(event) => props.setShortageReason(event.target.value)} maxLength={250} placeholder="سبب النقص (مطلوب عند كمية أكبر من صفر)" className="amos-field w-full" disabled={disabled} />
          <textarea value={props.shortageNote} onChange={(event) => props.setShortageNote(event.target.value)} maxLength={500} placeholder="ملاحظة تشغيلية (اختياري)" className="amos-field min-h-20 w-full" disabled={disabled} />
          <ActionButton type="submit" disabled={disabled || !props.shortageOrderItemId} loading={props.mutation === 'shortage'}>حفظ النقص</ActionButton>
        </form>
      )}

      {transitions.length > 0 && (
        <div className="amos-panel space-y-3 p-4">
          <label className="text-xs font-bold text-surface-300">انتقال حالة التجهيز</label>
          <select value={props.transitionTo} onChange={(event) => props.setTransitionTo(event.target.value)} className="amos-field w-full" disabled={disabled}>
            {transitions.map((transition) => <option key={transition} value={transition}>{transition}</option>)}
          </select>
          <p className="text-[11px] leading-5 text-surface-500">الانتقال إلى READY يمر حصريًا عبر خدمة الانتقالات القانونية، والخادم يرفضه عند وجود نقص أو تعبئة غير مكتملة.</p>
          <ActionButton onClick={props.onTransition} disabled={disabled || !props.transitionTo || !props.item.operational.initialized} loading={props.mutation === 'transition'}>تطبيق الانتقال القانوني</ActionButton>
        </div>
      )}

      {state === 'READY' && (
        <div className="amos-panel space-y-3 p-4">
          <label className="text-xs font-bold text-surface-300">حساب شركة التوصيل</label>
          {props.courierAccountsError && <ActionNotice tone="error">{props.courierAccountsError.message}</ActionNotice>}
          <select
            value={props.courierAccountId}
            onChange={(event) => props.setCourierAccountId(event.target.value)}
            className="amos-field w-full"
            disabled={disabled || props.courierAccountsLoading || props.courierAccounts.length === 0}
          >
            {props.courierAccounts.length === 0 ? <option value="">لا يوجد حساب مؤهل لهذا المستودع</option> : props.courierAccounts.map((account) => (
              <option key={account.id} value={account.id}>{account.provider.name} — {account.name}</option>
            ))}
          </select>
          <p className="text-[11px] leading-5 text-surface-500">لا يوجد اختيار تلقائي. الحساب يجب أن يكون مفعّلًا ومربوطًا بهذا المتجر والمستودع.</p>
          <ActionButton onClick={props.onHandoff} disabled={disabled || !props.courierAccountId} loading={props.mutation === 'handoff'}>تسليم إلى شركة التوصيل</ActionButton>
          {props.handoffResult && (
            <div className="border border-emerald-500/20 bg-emerald-500/5 p-3 text-[11px] text-emerald-100">
              <p>الحالة: <span className="font-data">{props.handoffResult.state}</span></p>
              <p>مرجع المزود: <span className="font-data" dir="ltr">{props.handoffResult.providerShipmentId || '—'}</span></p>
              <p>التتبع: <span className="font-data" dir="ltr">{props.handoffResult.trackingNumber || '—'}</span></p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function QuantityForm(props: {
  title: string;
  item: FulfillmentWorkItem;
  values: Record<string, string>;
  setValues: Dispatch<SetStateAction<Record<string, string>>>;
  maximum: 'reserved' | 'picked';
  onSubmit: (event: FormEvent) => void;
  disabled: boolean;
  loading: boolean;
  submitLabel: string;
}) {
  return (
    <form onSubmit={props.onSubmit} className="amos-panel space-y-3 p-4">
      <h4 className="text-xs font-bold text-surface-300">{props.title}</h4>
      {props.item.items.map((line) => {
        const maximum = props.maximum === 'reserved' ? Math.min(line.orderedQuantity, line.reservedQuantity) : line.pickedQuantity;
        return (
          <label key={line.orderItemId} className="grid grid-cols-[1fr_90px] items-center gap-3 text-xs">
            <span className="text-surface-400">{line.productName}<span className="font-data ms-1 text-surface-600">/ {maximum}</span></span>
            <input type="number" min={0} max={maximum} step={1} value={props.values[line.orderItemId] ?? '0'} onChange={(event) => props.setValues((current) => ({ ...current, [line.orderItemId]: event.target.value }))} className="amos-field" disabled={props.disabled} />
          </label>
        );
      })}
      <ActionButton type="submit" disabled={props.disabled} loading={props.loading}>{props.submitLabel}</ActionButton>
    </form>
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
          <table className="w-full min-w-[760px] text-right text-xs">
            <thead className="border-b border-surface-800 bg-surface-950/60 text-surface-500"><tr><th className="px-4 py-3">المنتج</th><th className="px-4 py-3 text-center">مطلوب</th><th className="px-4 py-3 text-center">محجوز</th><th className="px-4 py-3 text-center">ملتقط</th><th className="px-4 py-3 text-center">معبأ</th><th className="px-4 py-3 text-center">نقص</th><th className="px-4 py-3">ملاحظة</th></tr></thead>
            <tbody className="divide-y divide-surface-800">{item.items.map((line) => <tr key={line.orderItemId}><td className="px-4 py-3"><p className="font-bold text-surface-200">{line.productName}</p><p className="font-data mt-1 text-[10px] text-surface-600">{line.sku || line.variantName || '—'}</p></td><Quantity value={line.orderedQuantity} /><Quantity value={line.reservedQuantity} /><Quantity value={line.pickedQuantity} /><Quantity value={line.packedQuantity} /><Quantity value={line.shortageQuantity} alert={line.shortageQuantity > 0} /><td className="max-w-48 px-4 py-3 text-[11px] text-surface-500">{line.shortageReason || line.operationalNote || '—'}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Quantity({ value, alert = false }: { value: number; alert?: boolean }) {
  return <td className={`font-data px-4 py-3 text-center font-black ${alert ? 'text-red-300' : 'text-surface-300'}`}>{value}</td>;
}

function ActionButton({ children, disabled, loading, onClick, type = 'button', className = '' }: { children: ReactNode; disabled?: boolean; loading?: boolean; onClick?: () => void; type?: 'button' | 'submit'; className?: string }) {
  return <button type={type} onClick={onClick} disabled={disabled || loading} className={`inline-flex h-10 items-center justify-center border border-brand-500 bg-brand-500/10 px-4 text-xs font-black text-brand-200 transition hover:bg-brand-500/20 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}>{loading ? 'جارٍ التنفيذ…' : children}</button>;
}

function ActionNotice({ children, tone }: { children: ReactNode; tone: 'success' | 'error' }) {
  const className = tone === 'success' ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-200' : 'border-red-500/20 bg-red-500/5 text-red-200';
  return <div className={`border px-3 py-2 text-xs ${className}`}>{children}</div>;
}
