'use client';

import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { KeyRound, MapPinned, Plus, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { LoadingState } from '@/components/ui/LoadingState';
import {
  InlineNotice,
  OperationalErrorState,
  OperationsHeader,
  OperationsPage,
  PermissionDeniedState,
  ScopeChip,
  StoreRequiredState,
} from '@/components/operations/OperationsPrimitives';
import { courierAccountsApi } from '@/lib/api/shipping';
import { warehousesApi, WarehouseOperationsRecord } from '@/lib/api/warehouses';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import {
  CourierAccount,
  CourierCapability,
  CourierProviderProfile,
} from '@/types/shipping';

const capabilityLabels: Record<CourierCapability, string> = {
  TEST_CREDENTIALS: 'اختبار الاتصال',
  QUOTE_RATES: 'أسعار المزود',
  CREATE_SHIPMENT: 'إنشاء الشحنة',
  TRACK_SHIPMENT: 'التتبع',
  CANCEL_SHIPMENT: 'إلغاء الشحنة',
  UPDATE_SHIPMENT: 'تحديث الشحنة',
  GET_LABEL: 'الملصق',
  HOME_DELIVERY: 'التوصيل للمنزل',
  STOP_DESK: 'نقطة الاستلام',
  LOCATIONS: 'المواقع',
  WEBHOOKS: 'Webhooks',
};

const matrixCapabilities: CourierCapability[] = [
  'CREATE_SHIPMENT',
  'TRACK_SHIPMENT',
  'CANCEL_SHIPMENT',
  'QUOTE_RATES',
  'GET_LABEL',
  'HOME_DELIVERY',
  'STOP_DESK',
  'TEST_CREDENTIALS',
];

const verificationLabel = (status: CourierProviderProfile['verificationStatus']) => ({
  VERIFIED_INTERNAL: 'موثّق داخليًا',
  VERIFIED_OFFICIAL: 'موثّق رسميًا',
  UNVERIFIED_EXTERNAL: 'عقد خارجي غير موثّق',
}[status]);

const configurationLabel = (status: CourierAccount['configurationStatus']) => ({
  CONFIGURED: 'مهيّأ',
  UNCONFIGURED: 'غير مهيّأ',
  UNAVAILABLE_ADAPTER: 'المحوّل غير متاح',
  UNVERIFIED_EXTERNAL: 'عقد خارجي غير موثّق',
}[status]);

interface AccountFormState {
  providerCode: string;
  warehouseId: string;
  name: string;
  enabled: boolean;
  credentials: Record<string, string>;
}

const emptyForm = (): AccountFormState => ({
  providerCode: '',
  warehouseId: '',
  name: '',
  enabled: false,
  credentials: {},
});

export function CourierAccountsManager() {
  const {
    selectedStore,
    selectedStoreId,
    isLoading: isStoreLoading,
    isPermissionDenied,
    error: storeError,
    retry: retryStores,
  } = useStoreContext();
  const currentStoreRef = useRef<string | null>(selectedStoreId);
  currentStoreRef.current = selectedStoreId;
  const [accounts, setAccounts] = useState<CourierAccount[]>([]);
  const [providers, setProviders] = useState<CourierProviderProfile[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOperationsRecord[]>([]);
  const [loadedStoreId, setLoadedStoreId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [mutationError, setMutationError] = useState<SafeApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AccountFormState>(emptyForm);

  useEffect(() => {
    setAccounts([]);
    setProviders([]);
    setWarehouses([]);
    setLoadedStoreId(null);
    setEditingId(null);
    setForm(emptyForm());
    setIsSaving(false);
    setError(null);
    setMutationError(null);
    setNotice(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    const storeAtStart = selectedStoreId;
    let active = true;
    setIsLoading(true);
    setError(null);
    Promise.all([
      courierAccountsApi.list(storeAtStart),
      courierAccountsApi.providers(storeAtStart),
      warehousesApi.list(storeAtStart, { page: 1, limit: 100, active: true }),
    ])
      .then(([nextAccounts, nextProviders, warehouseResponse]) => {
        if (!active || currentStoreRef.current !== storeAtStart) return;
        setAccounts(nextAccounts);
        setProviders(nextProviders);
        setWarehouses(warehouseResponse.items);
        setLoadedStoreId(storeAtStart);
      })
      .catch((requestError: unknown) => {
        if (active && currentStoreRef.current === storeAtStart) {
          setError(toSafeApiError(requestError));
        }
      })
      .finally(() => {
        if (active && currentStoreRef.current === storeAtStart) setIsLoading(false);
      });
    return () => { active = false; };
  }, [refreshKey, selectedStoreId]);

  const scopedAccounts = loadedStoreId === selectedStoreId ? accounts : [];
  const scopedProviders = loadedStoreId === selectedStoreId ? providers : [];
  const scopedWarehouses = loadedStoreId === selectedStoreId ? warehouses : [];
  const selectedProvider = scopedProviders.find(
    (provider) => provider.code === form.providerCode,
  ) ?? null;

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm());
    setMutationError(null);
  };

  const editAccount = (account: CourierAccount) => {
    setEditingId(account.id);
    setForm({
      providerCode: account.provider.code,
      warehouseId: account.warehouse?.id ?? '',
      name: account.name,
      enabled: account.enabled,
      credentials: {},
    });
    setMutationError(null);
    setNotice(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedStoreId || !form.providerCode || !form.warehouseId || !form.name.trim()) return;
    const storeAtStart = selectedStoreId;
    setIsSaving(true);
    setMutationError(null);
    setNotice(null);
    const credentials = Object.fromEntries(
      Object.entries(form.credentials).filter(([, value]) => value.length > 0),
    );
    try {
      if (editingId) {
        await courierAccountsApi.update(storeAtStart, editingId, {
          warehouseId: form.warehouseId,
          name: form.name.trim(),
          enabled: form.enabled,
          ...(Object.keys(credentials).length > 0 ? { credentials } : {}),
        });
        if (currentStoreRef.current === storeAtStart) setNotice('تم تحديث حساب التوصيل بأمان.');
      } else {
        await courierAccountsApi.create(storeAtStart, {
          providerCode: form.providerCode,
          warehouseId: form.warehouseId,
          name: form.name.trim(),
          enabled: form.enabled,
          ...(Object.keys(credentials).length > 0 ? { credentials } : {}),
        });
        if (currentStoreRef.current === storeAtStart) setNotice('تم إنشاء حساب التوصيل وربطه بالمستودع المحدد.');
      }
      if (currentStoreRef.current === storeAtStart) {
        resetForm();
        setRefreshKey((value) => value + 1);
      }
    } catch (requestError: unknown) {
      if (currentStoreRef.current === storeAtStart) setMutationError(toSafeApiError(requestError));
    } finally {
      if (currentStoreRef.current === storeAtStart) setIsSaving(false);
    }
  };

  const toggleAccount = async (account: CourierAccount) => {
    if (!selectedStoreId) return;
    const storeAtStart = selectedStoreId;
    setIsSaving(true);
    setMutationError(null);
    setNotice(null);
    try {
      if (account.enabled) {
        await courierAccountsApi.disable(storeAtStart, account.id);
        if (currentStoreRef.current === storeAtStart) setNotice('تم تعطيل الحساب دون حذف سجله التاريخي.');
      } else {
        await courierAccountsApi.update(storeAtStart, account.id, { enabled: true });
        if (currentStoreRef.current === storeAtStart) setNotice('تم تفعيل الحساب بعد تحقق الخادم من الأهلية.');
      }
      if (currentStoreRef.current === storeAtStart) setRefreshKey((value) => value + 1);
    } catch (requestError: unknown) {
      if (currentStoreRef.current === storeAtStart) setMutationError(toSafeApiError(requestError));
    } finally {
      if (currentStoreRef.current === storeAtStart) setIsSaving(false);
    }
  };

  const testAccount = async (account: CourierAccount) => {
    if (!selectedStoreId) return;
    const storeAtStart = selectedStoreId;
    setIsSaving(true);
    setMutationError(null);
    setNotice(null);
    try {
      await courierAccountsApi.testCredentials(storeAtStart, account.id);
      if (currentStoreRef.current === storeAtStart) setNotice('نجح اختبار MOCK المحلي دون اتصال خارجي.');
    } catch (requestError: unknown) {
      if (currentStoreRef.current === storeAtStart) setMutationError(toSafeApiError(requestError));
    } finally {
      if (currentStoreRef.current === storeAtStart) setIsSaving(false);
    }
  };

  const enableProvider = async (provider: CourierProviderProfile) => {
    if (!selectedStoreId) return;
    const storeAtStart = selectedStoreId;
    setIsSaving(true);
    setMutationError(null);
    setNotice(null);
    try {
      await courierAccountsApi.enableProvider(storeAtStart, provider.code);
      if (currentStoreRef.current === storeAtStart) {
        setNotice('تم تفعيل مزود MOCK الموثّق لهذا المتجر دون إنشاء أسعار أو تعيين مزود افتراضي.');
        setRefreshKey((value) => value + 1);
      }
    } catch (requestError: unknown) {
      if (currentStoreRef.current === storeAtStart) setMutationError(toSafeApiError(requestError));
    } finally {
      if (currentStoreRef.current === storeAtStart) setIsSaving(false);
    }
  };

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="COURIER CONFIGURATION"
        title="حسابات التوصيل"
        description="إدارة حسابات شركات التوصيل حسب المتجر والمستودع، مع قدرات موثّقة وبيانات اعتماد مشفّرة."
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard/shipping" className="amos-button-secondary">عمليات الشحن</Link>
            {selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : null}
          </div>
        )}
      />

      {isStoreLoading ? (
        <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" />
      ) : isPermissionDenied ? (
        <PermissionDeniedState />
      ) : storeError ? (
        <OperationalErrorState
          error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }}
          onRetry={retryStores}
        />
      ) : !selectedStoreId ? (
        <StoreRequiredState />
      ) : error ? (
        <OperationalErrorState error={error} onRetry={() => setRefreshKey((value) => value + 1)} />
      ) : isLoading && loadedStoreId !== selectedStoreId ? (
        <LoadingState mode="page" text="جاري تحميل حسابات التوصيل…" />
      ) : (
        <>
          {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}
          {mutationError ? (
            <div className="border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              {mutationError.message}
            </div>
          ) : null}

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.8fr)]">
            <div className="amos-panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-surface-800 p-4">
                <div>
                  <h2 className="font-black text-surface-50">حسابات المتجر</h2>
                  <p className="mt-1 text-xs text-surface-500">لا يظهر أي حساب خارج المستودعات التابعة للمتجر المحدد.</p>
                </div>
                <button
                  type="button"
                  className="amos-button-secondary inline-flex items-center gap-2"
                  onClick={() => setRefreshKey((value) => value + 1)}
                  disabled={isLoading || isSaving}
                >
                  <RefreshCw className="h-4 w-4" /> تحديث
                </button>
              </div>
              {scopedAccounts.length === 0 ? (
                <div className="p-10 text-center">
                  <Truck className="mx-auto h-8 w-8 text-surface-600" />
                  <p className="mt-3 font-bold text-surface-300">لا توجد حسابات توصيل لهذا المتجر</p>
                  <p className="mt-1 text-xs text-surface-600">أنشئ حساب MOCK واحدًا للاختبار المحلي عند الحاجة.</p>
                </div>
              ) : (
                <div className="divide-y divide-surface-800">
                  {scopedAccounts.map((account) => (
                    <article key={account.id} className="space-y-3 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-black text-surface-50">{account.name}</h3>
                            <StatusBadge ok={account.enabled}>{account.enabled ? 'مفعّل' : 'معطّل'}</StatusBadge>
                            <StatusBadge ok={account.configured}>{configurationLabel(account.configurationStatus)}</StatusBadge>
                            <StatusBadge ok={account.handoffEligible}>{account.handoffEligible ? 'مؤهل للتسليم' : 'غير مؤهل'}</StatusBadge>
                          </div>
                          <p className="mt-2 text-xs text-surface-500">
                            {account.provider.displayName} · {account.warehouse ? `${account.warehouse.name} (${account.warehouse.code})` : 'لا يوجد مستودع صالح'}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {account.provider.capabilities.includes('TEST_CREDENTIALS') ? (
                            <button type="button" className="amos-button-secondary" disabled={isSaving} onClick={() => void testAccount(account)}>
                              اختبار الاتصال
                            </button>
                          ) : null}
                          <button type="button" className="amos-button-secondary" disabled={isSaving} onClick={() => editAccount(account)}>
                            الإعدادات
                          </button>
                          <button type="button" className="amos-button-secondary" disabled={isSaving} onClick={() => void toggleAccount(account)}>
                            {account.enabled ? 'تعطيل' : 'تفعيل'}
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {account.provider.capabilities.length > 0
                          ? account.provider.capabilities.map((capability) => (
                            <span key={capability} className="rounded-full border border-brand-500/20 bg-brand-500/5 px-2 py-1 text-[10px] font-bold text-brand-200">
                              {capabilityLabels[capability]}
                            </span>
                          ))
                          : <span className="text-xs text-amber-300">لا توجد قدرات إنتاجية موثّقة.</span>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={submit} className="amos-panel h-fit space-y-4 p-4">
              <div className="flex items-center gap-2">
                {editingId ? <KeyRound className="h-5 w-5 text-brand-300" /> : <Plus className="h-5 w-5 text-brand-300" />}
                <h2 className="font-black text-surface-50">{editingId ? 'تعديل الحساب' : 'إضافة حساب'}</h2>
              </div>
              <label className="block space-y-1.5 text-xs font-bold text-surface-300">
                <span>شركة التوصيل</span>
                <select
                  className="amos-field w-full"
                  value={form.providerCode}
                  disabled={Boolean(editingId) || isSaving}
                  onChange={(event) => {
                    const provider = scopedProviders.find((item) => item.code === event.target.value);
                    setForm((current) => ({
                      ...current,
                      providerCode: event.target.value,
                      enabled: provider?.handoffAvailable ? current.enabled : false,
                      credentials: {},
                    }));
                  }}
                  required
                >
                  <option value="">اختر المزود صراحةً</option>
                  {scopedProviders.map((provider) => (
                    <option key={provider.code} value={provider.code} disabled={!provider.accountCreationAllowed}>
                      {provider.displayName} — {verificationLabel(provider.verificationStatus)}
                      {!provider.enabledForStore ? ' — غير مفعّل للمتجر' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5 text-xs font-bold text-surface-300">
                <span>المستودع</span>
                <select
                  className="amos-field w-full"
                  value={form.warehouseId}
                  onChange={(event) => setForm((current) => ({ ...current, warehouseId: event.target.value }))}
                  disabled={isSaving}
                  required
                >
                  <option value="">اختر المستودع صراحةً</option>
                  {scopedWarehouses.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>{warehouse.name} — {warehouse.code}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5 text-xs font-bold text-surface-300">
                <span>اسم الحساب</span>
                <input
                  className="amos-field w-full"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  maxLength={120}
                  disabled={isSaving}
                  required
                />
              </label>

              {selectedProvider?.credentialFields.map((field) => (
                <label key={field.key} className="block space-y-1.5 text-xs font-bold text-surface-300">
                  <span>{field.label}</span>
                  <input
                    className="amos-field w-full"
                    type={field.secret ? 'password' : 'text'}
                    autoComplete={field.secret ? 'new-password' : 'off'}
                    value={form.credentials[field.key] ?? ''}
                    onChange={(event) => setForm((current) => ({
                      ...current,
                      credentials: { ...current.credentials, [field.key]: event.target.value },
                    }))}
                    required={!editingId && field.required}
                    placeholder={editingId && field.secret ? 'اتركه فارغًا للاحتفاظ بالقيمة الحالية' : undefined}
                    disabled={isSaving}
                  />
                </label>
              ))}

              <label className="flex items-center gap-2 text-xs font-bold text-surface-300">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(event) => setForm((current) => ({ ...current, enabled: event.target.checked }))}
                  disabled={isSaving || Boolean(selectedProvider && !selectedProvider.handoffAvailable)}
                />
                مفعّل
              </label>
              {selectedProvider?.verificationStatus === 'UNVERIFIED_EXTERNAL' ? (
                <InlineNotice>يمكن حفظ المزود الخارجي كحساب معطّل فقط؛ لا توجد بيانات اعتماد أو قدرات إنتاجية موثّقة.</InlineNotice>
              ) : null}
              <div className="flex gap-2">
                <button type="submit" className="amos-button-primary flex-1" disabled={isSaving || !form.providerCode || !form.warehouseId}>
                  {isSaving ? 'جاري الحفظ…' : editingId ? 'حفظ التعديلات' : 'إضافة حساب'}
                </button>
                {editingId ? <button type="button" className="amos-button-secondary" onClick={resetForm}>إلغاء</button> : null}
              </div>
            </form>
          </section>

          <ProviderCapabilityMatrix
            providers={scopedProviders}
            busy={isSaving}
            onEnable={(provider) => void enableProvider(provider)}
          />

          <section className="grid gap-4 md:grid-cols-2">
            <MappingGateCard title="خرائط مواقع المزود" description="Wilaya/Commune الداخلية ومعرّفات المزود تحتاج نموذج ربط مستقلًا بإصدار ومصدر موثّق." />
            <MappingGateCard title="مكاتب STOP_DESK" description="معرّف مكتب المزود مستقل عن Wilaya وCommune ولا يمكن تخزينه بأمان في الحقول النصية الحالية." />
          </section>
        </>
      )}
    </OperationsPage>
  );
}

function StatusBadge({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <span className={`rounded-full border px-2 py-1 text-[10px] font-black ${ok
      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
      : 'border-amber-500/30 bg-amber-500/10 text-amber-200'}`}>
      {children}
    </span>
  );
}

function ProviderCapabilityMatrix({
  providers,
  busy,
  onEnable,
}: {
  providers: CourierProviderProfile[];
  busy: boolean;
  onEnable: (provider: CourierProviderProfile) => void;
}) {
  return (
    <section className="amos-panel overflow-hidden">
      <div className="border-b border-surface-800 p-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-brand-300" />
          <h2 className="font-black text-surface-50">مصفوفة قدرات المزودين</h2>
        </div>
        <p className="mt-1 text-xs text-surface-500">للقراءة فقط؛ لا يمكن للحساب منح قدرة غير موجودة في السجل.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-[980px] w-full text-xs">
          <thead className="bg-surface-900/70 text-surface-400">
            <tr>
              <th className="p-3 text-start">المزود</th>
              {matrixCapabilities.map((capability) => <th key={capability} className="p-3 text-center">{capabilityLabels[capability]}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-800">
            {providers.map((provider) => (
              <tr key={provider.code}>
                <td className="p-3">
                  <p className="font-black text-surface-100">{provider.displayName}</p>
                  <p className="mt-1 text-[10px] text-surface-600">{verificationLabel(provider.verificationStatus)}</p>
                  {!provider.enabledForStore && provider.handoffAvailable ? (
                    <button
                      type="button"
                      className="amos-button-secondary mt-2 h-8 min-h-8 px-2 text-[10px]"
                      disabled={busy}
                      onClick={() => onEnable(provider)}
                    >
                      تفعيل للمتجر
                    </button>
                  ) : null}
                </td>
                {matrixCapabilities.map((capability) => (
                  <td key={capability} className={`p-3 text-center font-black ${provider.capabilities.includes(capability) ? 'text-emerald-300' : 'text-surface-700'}`}>
                    {provider.capabilities.includes(capability) ? '✓' : '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function MappingGateCard({ title, description }: { title: string; description: string }) {
  return (
    <article className="amos-panel p-4">
      <div className="flex items-center gap-2">
        <MapPinned className="h-5 w-5 text-amber-300" />
        <h2 className="font-black text-surface-50">{title}</h2>
      </div>
      <p className="mt-3 text-sm leading-6 text-surface-400">{description}</p>
      <p className="mt-3 text-[11px] font-bold text-amber-300">PRISMA GATE — لم تُنشأ بيانات أو خرائط غير موثّقة.</p>
    </article>
  );
}
