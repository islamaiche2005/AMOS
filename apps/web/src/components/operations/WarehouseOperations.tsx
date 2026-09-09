'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArchiveRestore,
  Boxes,
  Building2,
  MapPin,
  PackagePlus,
  PencilLine,
  Plus,
  Search,
  Warehouse,
} from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import {
  WarehouseInput,
  WarehouseOperationsRecord,
  warehousesApi,
} from '@/lib/api/warehouses';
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

type WarehouseFormState = {
  name: string;
  code: string;
  description: string;
  wilaya: string;
  commune: string;
  addressLine: string;
  isActive: boolean;
};

const emptyForm: WarehouseFormState = {
  name: '',
  code: '',
  description: '',
  wilaya: '',
  commune: '',
  addressLine: '',
  isActive: true,
};

export function WarehouseOperations() {
  const {
    selectedStore,
    selectedStoreId,
    isLoading: storeLoading,
    isPermissionDenied,
    error: storeError,
    retry: retryStores,
  } = useStoreContext();
  const currentStore = useRef(selectedStoreId);
  currentStore.current = selectedStoreId;
  const [warehouses, setWarehouses] = useState<WarehouseOperationsRecord[]>([]);
  const [loadedStoreId, setLoadedStoreId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<WarehouseOperationsRecord | null>(null);
  const [form, setForm] = useState<WarehouseFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [mutationError, setMutationError] = useState<SafeApiError | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<WarehouseOperationsRecord | null>(null);

  useEffect(() => {
    setWarehouses([]);
    setLoadedStoreId(null);
    setPage(1);
    setTotalPages(1);
    setDraftSearch('');
    setSearch('');
    setActiveFilter('all');
    setDrawerMode(null);
    setSelected(null);
    setForm(emptyForm);
    setMutationError(null);
    setSuccess(null);
    setStatusTarget(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    const requestedStore = selectedStoreId;
    let active = true;
    setLoading(true);
    setError(null);
    warehousesApi.list(requestedStore, {
      page,
      limit: 20,
      search: search || undefined,
      active: activeFilter === 'all' ? undefined : activeFilter === 'active',
    }).then((response) => {
      if (!active || currentStore.current !== requestedStore) return;
      setWarehouses(response.items ?? []);
      setLoadedStoreId(requestedStore);
      setTotalPages(Math.max(response.meta?.totalPages ?? 1, 1));
    }).catch((requestError: unknown) => {
      if (active && currentStore.current === requestedStore) setError(toSafeApiError(requestError));
    }).finally(() => {
      if (active && currentStore.current === requestedStore) setLoading(false);
    });
    return () => { active = false; };
  }, [activeFilter, page, refresh, search, selectedStoreId]);

  const visible = loadedStoreId === selectedStoreId ? warehouses : [];

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(draftSearch.trim());
  };

  const openCreate = () => {
    setSelected(null);
    setForm(emptyForm);
    setMutationError(null);
    setDrawerMode('create');
  };

  const openEdit = (warehouse: WarehouseOperationsRecord) => {
    setSelected(warehouse);
    setForm({
      name: warehouse.name,
      code: warehouse.code,
      description: warehouse.description ?? '',
      wilaya: warehouse.address?.wilaya ?? '',
      commune: warehouse.address?.commune ?? '',
      addressLine: warehouse.address?.addressLine ?? '',
      isActive: warehouse.isActive,
    });
    setMutationError(null);
    setDrawerMode('edit');
  };

  const saveWarehouse = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedStoreId || saving) return;
    const storeAtStart = selectedStoreId;
    setSaving(true);
    setMutationError(null);
    try {
      const input = toInput(form);
      if (drawerMode === 'edit' && selected) {
        await warehousesApi.update(storeAtStart, selected.id, input);
      } else {
        await warehousesApi.create(storeAtStart, input);
      }
      if (currentStore.current !== storeAtStart) return;
      setDrawerMode(null);
      setSelected(null);
      setSuccess(drawerMode === 'edit' ? 'تم حفظ بيانات المستودع.' : 'تم إنشاء المستودع دون إنشاء أي مخزون تلقائي.');
      setRefresh((value) => value + 1);
    } catch (requestError: unknown) {
      if (currentStore.current === storeAtStart) setMutationError(toSafeApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async () => {
    if (!selectedStoreId || !statusTarget || saving) return;
    const storeAtStart = selectedStoreId;
    setSaving(true);
    setMutationError(null);
    try {
      await warehousesApi.update(storeAtStart, statusTarget.id, { isActive: !statusTarget.isActive });
      if (currentStore.current !== storeAtStart) return;
      setSuccess(statusTarget.isActive
        ? 'تم تعطيل المستودع. بقي السجل التاريخي متاحًا، ولن يقبل استلامًا جديدًا.'
        : 'تم تفعيل المستودع وأصبح مؤهلًا للاختيار التشغيلي.');
      setStatusTarget(null);
      setRefresh((value) => value + 1);
    } catch (requestError: unknown) {
      if (currentStore.current === storeAtStart) setMutationError(toSafeApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="تشغيل المخزون"
        title="المستودعات"
        description="عرّف مواقع التخزين داخل المتجر المحدد، ثم استلم المخزون من خلال سجل الحركات المركزي."
        actions={selectedStore ? (
          <div className="flex flex-wrap items-center gap-2">
            <ScopeChip>{selectedStore.name}</ScopeChip>
            <button type="button" onClick={openCreate} className="amos-button-primary">
              <Plus className="h-4 w-4" /> إنشاء مستودع
            </button>
          </div>
        ) : undefined}
      />

      {storeLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" />
        : isPermissionDenied ? <PermissionDeniedState />
        : storeError ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} />
        : !selectedStoreId ? <StoreRequiredState />
        : (
          <div className="space-y-4">
            {success && <InlineNotice tone="success">{success}</InlineNotice>}
            {mutationError && !drawerMode && <OperationalErrorState error={mutationError} onRetry={() => setMutationError(null)} />}

            <form onSubmit={submitSearch} className="amos-panel grid gap-3 p-3 md:grid-cols-[minmax(220px,1fr)_190px_auto]">
              <label className="relative">
                <Search className="pointer-events-none absolute end-3 top-3 h-4 w-4 text-[rgb(var(--amos-text-muted))]" />
                <input className="amos-field pe-10" value={draftSearch} maxLength={100} onChange={(event) => setDraftSearch(event.target.value)} placeholder="ابحث بالاسم أو الرمز" />
              </label>
              <select className="amos-field" value={activeFilter} onChange={(event) => { setActiveFilter(event.target.value as typeof activeFilter); setPage(1); }}>
                <option value="all">كل الحالات</option>
                <option value="active">نشط</option>
                <option value="inactive">غير نشط</option>
              </select>
              <button type="submit" className="amos-button-secondary h-10 px-4 text-xs">بحث</button>
            </form>

            {error ? <OperationalErrorState error={error} onRetry={() => setRefresh((value) => value + 1)} />
              : loading && loadedStoreId !== selectedStoreId ? <LoadingState text="جاري تحميل مستودعات المتجر…" />
              : visible.length === 0 ? (
                <EmptyState
                  title="لا يوجد مستودع في هذا المتجر بعد"
                  description="أنشئ مستودعًا لتتمكن من إضافة مخزون المنتجات وإدارة الكميات."
                  icon={<Warehouse className="h-7 w-7 text-brand-500" />}
                  primaryAction={{ label: 'إنشاء مستودع', onClick: openCreate }}
                  className="amos-panel min-h-72 border-solid"
                />
              ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                  {visible.map((warehouse) => (
                    <WarehouseCard
                      key={warehouse.id}
                      warehouse={warehouse}
                      onEdit={() => openEdit(warehouse)}
                      onStatus={() => setStatusTarget(warehouse)}
                    />
                  ))}
                </div>
              )}

            {visible.length > 0 && (
              <div className="flex items-center justify-between">
                <span className="amos-muted text-xs">صفحة {page} من {totalPages}</span>
                <div className="flex gap-2">
                  <button className="amos-button-secondary h-9 px-3 text-xs" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>السابق</button>
                  <button className="amos-button-secondary h-9 px-3 text-xs" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)}>التالي</button>
                </div>
              </div>
            )}
          </div>
        )}

      {drawerMode && (
        <OperationsDrawer
          title={drawerMode === 'create' ? 'إنشاء مستودع' : `تعديل ${selected?.name ?? 'المستودع'}`}
          subtitle={selectedStore?.name}
          onClose={() => { if (!saving) setDrawerMode(null); }}
        >
          <WarehouseForm form={form} setForm={setForm} saving={saving} error={mutationError} onSubmit={saveWarehouse} onCancel={() => setDrawerMode(null)} />
        </OperationsDrawer>
      )}

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        title={statusTarget?.isActive ? 'تعطيل المستودع' : 'تفعيل المستودع'}
        description={statusTarget?.isActive
          ? 'سيتوقف المستودع عن الظهور في عمليات الاستلام والاختيار الجديدة، مع بقاء أدلة المخزون التاريخية.'
          : 'سيصبح المستودع مؤهلًا للاستلام والاختيار التشغيلي داخل هذا المتجر.'}
        confirmLabel={statusTarget?.isActive ? 'تعطيل' : 'تفعيل'}
        loading={saving}
        variant={statusTarget?.isActive ? 'warning' : 'info'}
        onConfirm={() => void changeStatus()}
        onCancel={() => setStatusTarget(null)}
      />
    </OperationsPage>
  );
}

function WarehouseCard({
  warehouse,
  onEdit,
  onStatus,
}: {
  warehouse: WarehouseOperationsRecord;
  onEdit: () => void;
  onStatus: () => void;
}) {
  const location = [warehouse.address?.wilaya, warehouse.address?.commune]
    .filter(Boolean)
    .join(' · ');
  const denominator = warehouse.totals.available
    + warehouse.totals.reserved
    + warehouse.totals.damaged
    + warehouse.totals.returnedInspectionPending;
  const width = (value: number) => denominator > 0 ? `${Math.max((value / denominator) * 100, 2)}%` : '0%';

  return (
    <article className="amos-panel overflow-hidden">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center border border-brand-500/20 bg-brand-500/10 text-brand-700 dark:text-brand-300">
            <Warehouse className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="amos-heading truncate text-sm font-black">{warehouse.name}</h2>
              <StatusPill status={warehouse.isActive ? 'ACTIVE' : 'INACTIVE'} />
            </div>
            <p className="amos-muted mt-1 font-mono text-[10px]">{warehouse.code} · {warehouse.type}</p>
            <p className="amos-muted mt-2 flex items-center gap-1.5 text-xs">
              <MapPin className="h-3.5 w-3.5" /> {location || 'لم يُحدد موقع بعد'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={onEdit} className="amos-button-secondary h-9 px-3 text-xs">
            <PencilLine className="h-3.5 w-3.5" /> تعديل
          </button>
          <button type="button" onClick={onStatus} className="amos-button-secondary h-9 px-3 text-xs">
            <ArchiveRestore className="h-3.5 w-3.5" /> {warehouse.isActive ? 'تعطيل' : 'تفعيل'}
          </button>
        </div>
      </div>

      <div className="border-y border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] px-5 py-4">
        <div className="grid grid-cols-3 gap-3">
          <Metric label="متغيرات مخزنة" value={warehouse.totals.inventoryItems} />
          <Metric label="فعلي" value={warehouse.totals.onHand} />
          <Metric label="متاح" value={warehouse.totals.available} tone="success" />
          <Metric label="محجوز" value={warehouse.totals.reserved} />
          <Metric label="منخفض" value={warehouse.totals.lowStockItems} tone={warehouse.totals.lowStockItems ? 'warning' : undefined} />
          <Metric label="تالف" value={warehouse.totals.damaged} tone={warehouse.totals.damaged ? 'danger' : undefined} />
        </div>
        <div className="mt-4">
          <div className="mb-1.5 flex justify-between text-[10px] text-[rgb(var(--amos-text-muted))]">
            <span>توزيع الرصيد الموثق</span>
            <span>{denominator || 0} وحدة</span>
          </div>
          <div className="flex h-2 overflow-hidden rounded-full bg-[rgb(var(--amos-input))]" aria-label="توزيع الرصيد">
            <span className="bg-emerald-500" style={{ width: width(warehouse.totals.available) }} />
            <span className="bg-amber-500" style={{ width: width(warehouse.totals.reserved) }} />
            <span className="bg-red-500" style={{ width: width(warehouse.totals.damaged) }} />
            <span className="bg-violet-500" style={{ width: width(warehouse.totals.returnedInspectionPending) }} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 p-4">
        <Link href="/dashboard/inventory" className="amos-button-secondary h-9 px-3 text-xs">
          <Boxes className="h-3.5 w-3.5" /> عرض المخزون
        </Link>
        {warehouse.isActive ? (
          <Link href="/dashboard/products" className="amos-button-primary h-9 px-3 text-xs">
            <PackagePlus className="h-3.5 w-3.5" /> إضافة مخزون من منتج
          </Link>
        ) : (
          <span className="amos-muted text-[11px]">فعّل المستودع قبل استلام مخزون جديد.</span>
        )}
      </div>
    </article>
  );
}

function WarehouseForm({
  form,
  setForm,
  saving,
  error,
  onSubmit,
  onCancel,
}: {
  form: WarehouseFormState;
  setForm: React.Dispatch<React.SetStateAction<WarehouseFormState>>;
  saving: boolean;
  error: SafeApiError | null;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
}) {
  const change = (key: keyof WarehouseFormState, value: string | boolean) => {
    setForm((current) => ({ ...current, [key]: value }));
  };
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error && <OperationalErrorState error={error} onRetry={() => undefined} />}
      <InlineNotice tone="neutral">إنشاء المستودع لا ينشئ أرصدة مخزون. أول رصيد يظهر فقط بعد استلام موثق.</InlineNotice>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="اسم المستودع" required>
          <input className="amos-field" value={form.name} maxLength={100} onChange={(event) => change('name', event.target.value)} required />
        </Field>
        <Field label="الرمز" required hint="حروف إنجليزية كبيرة وأرقام وشرطة فقط.">
          <input className="amos-field font-mono" value={form.code} maxLength={50} pattern="[A-Z0-9_-]+" onChange={(event) => change('code', event.target.value.toUpperCase())} required />
        </Field>
      </div>
      <Field label="الوصف">
        <textarea className="amos-field min-h-24" value={form.description} maxLength={500} onChange={(event) => change('description', event.target.value)} />
      </Field>
      <div className="amos-panel space-y-4 p-4">
        <div>
          <h3 className="amos-heading flex items-center gap-2 text-xs font-black"><MapPin className="h-4 w-4 text-brand-500" /> الموقع</h3>
          <p className="amos-muted mt-1 text-[11px]">هذه بيانات تشغيلية داخلية، وليست رموز شركة توصيل.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="الولاية"><input className="amos-field" value={form.wilaya} maxLength={120} onChange={(event) => change('wilaya', event.target.value)} /></Field>
          <Field label="البلدية"><input className="amos-field" value={form.commune} maxLength={160} onChange={(event) => change('commune', event.target.value)} /></Field>
        </div>
        <Field label="العنوان"><input className="amos-field" value={form.addressLine} maxLength={300} onChange={(event) => change('addressLine', event.target.value)} /></Field>
      </div>
      <label className="flex items-center gap-2 text-xs font-black text-[rgb(var(--amos-text))]">
        <input type="checkbox" checked={form.isActive} onChange={(event) => change('isActive', event.target.checked)} /> نشط ومتاح للعمليات الجديدة
      </label>
      <div className="flex gap-2 border-t border-[rgb(var(--amos-border))] pt-4">
        <button type="submit" disabled={saving} className="amos-button-primary">{saving ? 'جاري الحفظ…' : 'حفظ'}</button>
        <button type="button" disabled={saving} onClick={onCancel} className="amos-button-secondary">إلغاء</button>
      </div>
    </form>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone?: 'success' | 'warning' | 'danger' }) {
  const color = tone === 'success'
    ? 'text-emerald-700 dark:text-emerald-300'
    : tone === 'warning'
      ? 'text-amber-700 dark:text-amber-300'
      : tone === 'danger'
        ? 'text-red-700 dark:text-red-300'
        : 'text-[rgb(var(--amos-text))]';
  return <div><p className="amos-muted text-[10px]">{label}</p><p className={`mt-1 font-mono text-lg font-black ${color}`}>{value}</p></div>;
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-black text-[rgb(var(--amos-text))]">{label}{required && <span className="text-red-600"> *</span>}</span>
      {children}
      {hint && <span className="amos-muted mt-1 block text-[10px]">{hint}</span>}
    </label>
  );
}

function toInput(form: WarehouseFormState): WarehouseInput {
  return {
    name: form.name.trim(),
    code: form.code.trim().toUpperCase(),
    description: form.description.trim() || undefined,
    address: {
      wilaya: form.wilaya.trim() || undefined,
      commune: form.commune.trim() || undefined,
      addressLine: form.addressLine.trim() || undefined,
    },
    isActive: form.isActive,
  };
}
