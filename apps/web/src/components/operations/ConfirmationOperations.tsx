'use client';

import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { PhoneCall, Search, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useStoreContext } from '@/components/layout/StoreContext';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { confirmationCenterApi } from '@/lib/api/operations';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import {
  ConfirmationAssignee,
  ConfirmationAttemptChannel,
  ConfirmationAttemptOutcome,
  ConfirmationWorkItem,
} from '@/types/operations';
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

const nextConfirmationStates: Record<string, string[]> = {
  PENDING: ['ATTEMPTING', 'CONFIRMED', 'REJECTED', 'EXPIRED'],
  ATTEMPTING: ['CONFIRMED', 'REJECTED', 'EXPIRED'],
};

type ConfirmationMutation = 'assign' | 'attempt' | 'transition';

export function ConfirmationOperations() {
  const { selectedStore, selectedStoreId, isLoading: isStoreLoading, isPermissionDenied, error: storeError, retry: retryStores } = useStoreContext();
  const currentStoreRef = useRef<string | null>(selectedStoreId);
  currentStoreRef.current = selectedStoreId;
  const [loadedItems, setItems] = useState<ConfirmationWorkItem[]>([]);
  const [listStoreId, setListStoreId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [state, setState] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [loadedDetail, setDetail] = useState<ConfirmationWorkItem | null>(null);
  const [detailStoreId, setDetailStoreId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<SafeApiError | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [assignees, setAssignees] = useState<ConfirmationAssignee[]>([]);
  const [assigneeError, setAssigneeError] = useState<SafeApiError | null>(null);
  const [assigneeId, setAssigneeId] = useState('');
  const [attemptOutcome, setAttemptOutcome] = useState<ConfirmationAttemptOutcome>('NO_ANSWER');
  const [attemptChannel, setAttemptChannel] = useState<ConfirmationAttemptChannel>('PHONE');
  const [attemptNotes, setAttemptNotes] = useState('');
  const [transitionTo, setTransitionTo] = useState('');
  const [transitionReason, setTransitionReason] = useState('');
  const [transitionNotes, setTransitionNotes] = useState('');
  const [mutation, setMutation] = useState<ConfirmationMutation | null>(null);
  const [mutationError, setMutationError] = useState<SafeApiError | null>(null);
  const [mutationSuccess, setMutationSuccess] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<'assign' | 'transition' | null>(null);
  const items = listStoreId === selectedStoreId ? loadedItems : [];
  const detail = detailStoreId === selectedStoreId ? loadedDetail : null;

  useEffect(() => setPage(1), [search, selectedStoreId, state]);

  useEffect(() => {
    setItems([]);
    setListStoreId(null);
    setTotalPages(1);
    setDetailId(null);
    setDetail(null);
    setDetailStoreId(null);
    setDetailError(null);
    setAssignees([]);
    setAssigneeError(null);
    setAssigneeId('');
    setMutation(null);
    setMutationError(null);
    setMutationSuccess(null);
    setPendingConfirm(null);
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
        setListStoreId(selectedStoreId);
        setTotalPages(Math.max(response.meta?.totalPages ?? 1, 1));
      })
      .catch((requestError: unknown) => { if (active) setError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [page, refreshKey, search, selectedStoreId, state]);

  useEffect(() => {
    if (!selectedStoreId || !detailId) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    setDetailError(null);
    confirmationCenterApi.detail(selectedStoreId, detailId)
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
    if (!selectedStoreId || !detailId) {
      setAssignees([]);
      return;
    }
    let active = true;
    setAssigneeError(null);
    confirmationCenterApi.assignees(selectedStoreId)
      .then((response) => { if (active) setAssignees(response ?? []); })
      .catch((requestError: unknown) => {
        if (!active) return;
        setAssignees([]);
        setAssigneeError(toSafeApiError(requestError));
      });
    return () => { active = false; };
  }, [detailId, selectedStoreId]);

  useEffect(() => {
    const options = detail ? nextConfirmationStates[detail.confirmationState] ?? [] : [];
    setTransitionTo(options[0] ?? '');
    setAssigneeId(detail?.operational.assignee?.membershipId ?? '');
  }, [detail]);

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

  const runMutation = async (
    kind: ConfirmationMutation,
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

  const submitAttempt = (event: FormEvent) => {
    event.preventDefault();
    void runMutation('attempt', 'تم تسجيل محاولة التأكيد.', (storeId, orderId) => (
      confirmationCenterApi.recordAttempt(storeId, orderId, {
        outcome: attemptOutcome,
        channel: attemptChannel,
        notes: attemptNotes.trim() || undefined,
      })
    )).then((succeeded) => {
      if (succeeded) setAttemptNotes('');
    });
  };

  const confirmPendingAction = async () => {
    if (pendingConfirm === 'assign' && assigneeId) {
      await runMutation('assign', 'تم تحديث مسؤول التأكيد.', (storeId, orderId) => (
        confirmationCenterApi.assign(storeId, orderId, assigneeId)
      ));
    } else if (pendingConfirm === 'transition' && transitionTo) {
      await runMutation('transition', 'تم تطبيق انتقال التأكيد القانوني.', (storeId, orderId) => (
        confirmationCenterApi.transition(storeId, orderId, {
          to: transitionTo,
          reason: transitionReason.trim() || undefined,
          notes: transitionNotes.trim() || undefined,
        })
      ));
    }
    setPendingConfirm(null);
  };

  return (
    <OperationsPage>
      <OperationsHeader eyebrow="CONFIRMATION QUEUE" title="مركز التأكيد" description="طابور حقيقي وإجراءات مقيدة بالمتجر وصلاحيات التأكيد والانتقالات القانونية." actions={selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : undefined} />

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
        <OperationsDrawer title={detail ? `الطلب #${detail.order.orderNumber}` : 'تفاصيل التأكيد'} subtitle="تفاصيل وإجراءات تشغيلية محكومة بالخادم" onClose={() => setDetailId(null)}>
          {detailLoading && !detail ? <LoadingState text="جاري تحميل التفاصيل…" /> : detailError ? <OperationalErrorState error={detailError} onRetry={() => setDetailRefreshKey((current) => current + 1)} /> : detail ? (
            <div className="space-y-5">
              <ConfirmationDetail item={detail} />
              <ConfirmationActions
                item={detail}
                assignees={assignees}
                assigneeError={assigneeError}
                assigneeId={assigneeId}
                setAssigneeId={setAssigneeId}
                attemptOutcome={attemptOutcome}
                setAttemptOutcome={setAttemptOutcome}
                attemptChannel={attemptChannel}
                setAttemptChannel={setAttemptChannel}
                attemptNotes={attemptNotes}
                setAttemptNotes={setAttemptNotes}
                transitionTo={transitionTo}
                setTransitionTo={setTransitionTo}
                transitionReason={transitionReason}
                setTransitionReason={setTransitionReason}
                transitionNotes={transitionNotes}
                setTransitionNotes={setTransitionNotes}
                mutation={mutation}
                mutationError={mutationError}
                mutationSuccess={mutationSuccess}
                onAssign={() => setPendingConfirm('assign')}
                onAttempt={submitAttempt}
                onTransition={() => setPendingConfirm('transition')}
              />
            </div>
          ) : null}
        </OperationsDrawer>
      )}

      <ConfirmDialog
        isOpen={pendingConfirm !== null}
        title={pendingConfirm === 'assign' ? 'تأكيد إسناد الطلب' : 'تأكيد انتقال حالة التأكيد'}
        description={pendingConfirm === 'assign' ? 'سيتم تغيير مسؤول التأكيد لهذا الطلب ضمن المتجر الحالي.' : `سيطلب من الخادم نقل حالة التأكيد إلى ${transitionTo}.`}
        confirmLabel="متابعة"
        loading={mutation !== null}
        onConfirm={() => void confirmPendingAction()}
        onCancel={() => setPendingConfirm(null)}
      />
    </OperationsPage>
  );
}

function ConfirmationActions(props: {
  item: ConfirmationWorkItem;
  assignees: ConfirmationAssignee[];
  assigneeError: SafeApiError | null;
  assigneeId: string;
  setAssigneeId: (value: string) => void;
  attemptOutcome: ConfirmationAttemptOutcome;
  setAttemptOutcome: (value: ConfirmationAttemptOutcome) => void;
  attemptChannel: ConfirmationAttemptChannel;
  setAttemptChannel: (value: ConfirmationAttemptChannel) => void;
  attemptNotes: string;
  setAttemptNotes: (value: string) => void;
  transitionTo: string;
  setTransitionTo: (value: string) => void;
  transitionReason: string;
  setTransitionReason: (value: string) => void;
  transitionNotes: string;
  setTransitionNotes: (value: string) => void;
  mutation: ConfirmationMutation | null;
  mutationError: SafeApiError | null;
  mutationSuccess: string | null;
  onAssign: () => void;
  onAttempt: (event: FormEvent) => void;
  onTransition: () => void;
}) {
  const transitions = nextConfirmationStates[props.item.confirmationState] ?? [];
  const disabled = props.mutation !== null;
  return (
    <section className="space-y-4 border-t border-surface-800 pt-5">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-400">SAFE ACTIONS</p>
        <h3 className="mt-1 text-sm font-black text-white">إجراءات التأكيد</h3>
      </div>
      {props.mutationSuccess && <ActionNotice tone="success">{props.mutationSuccess}</ActionNotice>}
      {props.mutationError && <ActionNotice tone="error">{props.mutationError.message}</ActionNotice>}

      {!props.assigneeError ? (
        <div className="amos-panel p-4">
          <label className="text-xs font-bold text-surface-300">إسناد مسؤول التأكيد</label>
          <div className="mt-2 flex gap-2">
            <select value={props.assigneeId} onChange={(event) => props.setAssigneeId(event.target.value)} className="amos-field flex-1" disabled={disabled}>
              <option value="">اختر مسؤولًا</option>
              {props.assignees.map((assignee) => <option key={assignee.membershipId} value={assignee.membershipId}>{assignee.name}</option>)}
            </select>
            <ActionButton onClick={props.onAssign} disabled={disabled || !props.assigneeId} loading={props.mutation === 'assign'}>إسناد</ActionButton>
          </div>
        </div>
      ) : props.assigneeError.kind === 'permission' ? (
        <ActionNotice tone="neutral">لا تملك صلاحية إسناد أعمال التأكيد.</ActionNotice>
      ) : (
        <ActionNotice tone="error">تعذر تحميل قائمة المسؤولين المؤهلين.</ActionNotice>
      )}

      <form onSubmit={props.onAttempt} className="amos-panel space-y-3 p-4">
        <label className="text-xs font-bold text-surface-300">تسجيل محاولة تواصل</label>
        <div className="grid gap-2 sm:grid-cols-2">
          <select value={props.attemptOutcome} onChange={(event) => props.setAttemptOutcome(event.target.value as ConfirmationAttemptOutcome)} className="amos-field" disabled={disabled}>
            <option value="ANSWERED">تم الرد</option>
            <option value="NO_ANSWER">لا إجابة</option>
            <option value="BUSY">مشغول</option>
            <option value="UNREACHABLE">متعذر الوصول</option>
            <option value="CALLBACK_REQUESTED">طلب معاودة الاتصال</option>
          </select>
          <select value={props.attemptChannel} onChange={(event) => props.setAttemptChannel(event.target.value as ConfirmationAttemptChannel)} className="amos-field" disabled={disabled}>
            <option value="PHONE">هاتف</option>
            <option value="MANUAL">يدوي</option>
          </select>
        </div>
        <textarea value={props.attemptNotes} onChange={(event) => props.setAttemptNotes(event.target.value)} maxLength={500} placeholder="ملاحظة آمنة (اختياري)" className="amos-field min-h-20 w-full" disabled={disabled} />
        <ActionButton type="submit" disabled={disabled} loading={props.mutation === 'attempt'}>تسجيل المحاولة</ActionButton>
      </form>

      {transitions.length > 0 && (
        <div className="amos-panel space-y-3 p-4">
          <label className="text-xs font-bold text-surface-300">انتقال حالة التأكيد</label>
          <select value={props.transitionTo} onChange={(event) => props.setTransitionTo(event.target.value)} className="amos-field w-full" disabled={disabled}>
            {transitions.map((transition) => <option key={transition} value={transition}>{transition}</option>)}
          </select>
          <input value={props.transitionReason} onChange={(event) => props.setTransitionReason(event.target.value)} maxLength={250} placeholder="السبب (اختياري)" className="amos-field w-full" disabled={disabled} />
          <textarea value={props.transitionNotes} onChange={(event) => props.setTransitionNotes(event.target.value)} maxLength={500} placeholder="ملاحظات الانتقال (اختياري)" className="amos-field min-h-20 w-full" disabled={disabled} />
          <ActionButton onClick={props.onTransition} disabled={disabled || !props.transitionTo} loading={props.mutation === 'transition'}>تطبيق الانتقال القانوني</ActionButton>
        </div>
      )}
    </section>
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
        <div className="flex items-center justify-between gap-3"><h3 className="text-xs font-black text-white">العميل والتوصيل</h3>{item.customer.id && <Link href={`/dashboard/customers/${encodeURIComponent(item.customer.id)}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-300 hover:text-brand-200"><UserRound className="h-3.5 w-3.5" /> ملف العميل</Link>}</div>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <DetailRow label="الاسم" value={item.customer.name} />
          <DetailRow label="الهاتف" value={item.customer.phone} dir="ltr" />
          <DetailRow label="الهاتف الثاني" value={item.customer.secondaryPhone} dir="ltr" />
          <DetailRow label="الولاية" value={item.delivery.wilaya?.nameAr || item.delivery.wilaya?.nameFr} />
          <DetailRow label="البلدية" value={item.delivery.commune} />
          <DetailRow label="نمط التوصيل" value={item.delivery.mode === 'STOP_DESK' ? 'مكتب / Stop Desk' : 'توصيل منزلي'} />
          <div className="sm:col-span-2"><dt className="text-surface-600">العنوان</dt><dd className="mt-1 text-surface-200">{item.delivery.address || '—'}</dd></div>
        </dl>
      </section>
      <section className="amos-panel overflow-hidden">
        <div className="border-b border-surface-800 px-4 py-3"><h3 className="text-xs font-black text-white">بنود الطلب</h3></div>
        <div className="divide-y divide-surface-800">
          {item.commercial.items.map((line, index) => <div key={`${line.productId ?? line.productName}-${index}`} className="flex items-center justify-between gap-3 px-4 py-3 text-xs"><div><p className="font-bold text-surface-200">{line.productName}</p><p className="mt-1 text-surface-600">{line.variantName || 'بدون متغير'}</p></div><span className="font-data text-surface-300">{line.quantity} × {Number(line.unitPrice).toLocaleString('ar-DZ')}</span></div>)}
        </div>
        <dl className="space-y-2 border-t border-surface-800 bg-surface-950/50 px-4 py-3 text-xs">
          <TotalRow label="المجموع الفرعي" value={item.commercial.subtotal} currency={item.commercial.currency} />
          <TotalRow label="الشحن" value={item.commercial.shipping} currency={item.commercial.currency} />
          <TotalRow label="الإجمالي" value={item.commercial.total} currency={item.commercial.currency} strong />
        </dl>
      </section>
      <section className="amos-panel p-4">
        <h3 className="text-xs font-black text-white">سجل المحاولات</h3>
        {item.attempts?.length ? <div className="mt-3 space-y-2">{item.attempts.map((attempt) => <div key={attempt.id} className="border border-surface-800 bg-surface-950/50 p-3"><div className="flex items-center justify-between gap-3"><StatusPill status={attempt.outcome} /><span className="text-[11px] text-surface-500">{new Date(attempt.occurredAt).toLocaleString('ar-DZ')}</span></div><p className="mt-2 text-[11px] text-surface-500">{attempt.channel}{attempt.notes ? ` — ${attempt.notes}` : ''}</p></div>)}</div> : <p className="mt-3 text-xs text-surface-600">لا توجد محاولات مسجلة.</p>}
      </section>
      <section className="amos-panel p-4">
        <h3 className="text-xs font-black text-white">الملاحظات التشغيلية</h3>
        {item.notes?.length ? <div className="mt-3 space-y-2">{item.notes.map((note) => <div key={note.id} className="border border-surface-800 p-3 text-xs text-surface-300"><p>{note.content}</p><p className="mt-2 text-[10px] text-surface-600">{new Date(note.createdAt).toLocaleString('ar-DZ')}</p></div>)}</div> : <p className="mt-3 text-xs text-surface-600">لا توجد ملاحظات.</p>}
      </section>
    </div>
  );
}

function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="amos-panel p-3"><p className="text-[10px] font-bold text-surface-600">{label}</p><div className="mt-2 text-xs text-surface-200">{children}</div></div>;
}

function DetailRow({ label, value, dir }: { label: string; value?: string | null; dir?: 'ltr' | 'rtl' }) {
  return <div><dt className="text-surface-600">{label}</dt><dd dir={dir} className="mt-1 text-surface-200">{value || '—'}</dd></div>;
}

function TotalRow({ label, value, currency, strong = false }: { label: string; value: number | string; currency: string; strong?: boolean }) {
  const formatted = currency === 'DZD' ? dzd.format(Number(value)) : `${Number(value).toLocaleString('ar-DZ')} ${currency}`;
  return <div className="flex items-center justify-between"><dt className="text-surface-500">{label}</dt><dd className={`font-data ${strong ? 'font-black text-white' : 'text-surface-300'}`}>{formatted}</dd></div>;
}

function ActionButton({ children, disabled, loading, onClick, type = 'button' }: { children: ReactNode; disabled?: boolean; loading?: boolean; onClick?: () => void; type?: 'button' | 'submit' }) {
  return <button type={type} onClick={onClick} disabled={disabled || loading} className="inline-flex h-10 items-center justify-center border border-brand-500 bg-brand-500/10 px-4 text-xs font-black text-brand-200 transition hover:bg-brand-500/20 disabled:cursor-not-allowed disabled:opacity-50">{loading ? 'جارٍ التنفيذ…' : children}</button>;
}

function ActionNotice({ children, tone }: { children: ReactNode; tone: 'success' | 'error' | 'neutral' }) {
  const className = tone === 'success' ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-200' : tone === 'error' ? 'border-red-500/20 bg-red-500/5 text-red-200' : 'border-surface-800 bg-surface-900 text-surface-400';
  return <div className={`border px-3 py-2 text-xs ${className}`}>{children}</div>;
}
