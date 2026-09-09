'use client';

import Image from 'next/image';
import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Archive, Boxes, ExternalLink, ImageIcon, PackagePlus, Plus, Save, Store, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useStoreContext } from '@/components/layout/StoreContext';
import { LoadingState } from '@/components/ui/LoadingState';
import { inventoryOperationsApi, InventoryWarehouseSummary } from '@/lib/api/inventory';
import {
  Product,
  ProductInput,
  ProductStatus,
  ProductVariant,
  VariantInput,
  createProduct,
  createVariant,
  getProduct,
  updateProduct,
  updateVariant,
} from '@/lib/api/products';
import { toSafeApiError } from '@/lib/safe-api-error';
import {
  InlineNotice,
  OperationalErrorState,
  OperationsHeader,
  OperationsPage,
  PermissionDeniedState,
  ScopeChip,
  StoreRequiredState,
} from '@/components/operations/OperationsPrimitives';

type FormState = {
  name: string;
  slug: string;
  description: string;
  status: ProductStatus;
  sku: string;
  barcode: string;
  price: string;
  compareAtPrice: string;
  costPrice: string;
  weight: string;
  trackInventory: boolean;
};

const emptyForm: FormState = {
  name: '', slug: '', description: '', status: 'DRAFT', sku: '', barcode: '',
  price: '', compareAtPrice: '', costPrice: '', weight: '', trackInventory: true,
};

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const {
    selectedStore,
    selectedStoreId,
    isLoading: storeLoading,
    isPermissionDenied,
    error: storeError,
    retry: retryStores,
  } = useStoreContext();
  const activeStore = useRef(selectedStoreId);
  activeStore.current = selectedStoreId;
  const previousStore = useRef<string | null>(null);
  const dirty = useRef(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(Boolean(productId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ReturnType<typeof toSafeApiError> | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [storeSwitchNotice, setStoreSwitchNotice] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [warehouses, setWarehouses] = useState<InventoryWarehouseSummary[]>([]);
  const [warehouseId, setWarehouseId] = useState('');
  const [stockVariantId, setStockVariantId] = useState('');
  const [stockQuantity, setStockQuantity] = useState('1');
  const [stockBusy, setStockBusy] = useState(false);
  const [variantDraft, setVariantDraft] = useState({ name: '', color: '', size: '', sku: '', barcode: '', price: '' });
  const [variantBusy, setVariantBusy] = useState(false);

  useEffect(() => {
    if (previousStore.current && previousStore.current !== selectedStoreId && dirty.current) {
      setStoreSwitchNotice('تم تغيير المتجر. ألغيت المسودة غير المحفوظة لحماية علاقة المنتج بالمتجر السابق.');
    } else {
      setStoreSwitchNotice(null);
    }
    previousStore.current = selectedStoreId;
    dirty.current = false;
    setForm(emptyForm);
    setProduct(null);
    setWarehouses([]);
    setWarehouseId('');
    setStockVariantId('');
    setError(null);
    setSuccess(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    const requestedStore = selectedStoreId;
    let active = true;
    inventoryOperationsApi.warehouses(requestedStore, { page: 1, limit: 100, active: true })
      .then((response) => {
        if (!active || activeStore.current !== requestedStore) return;
        const values = response.items ?? [];
        setWarehouses(values);
        setWarehouseId(values.length === 1 ? values[0].id : '');
      })
      .catch(() => { if (active) setWarehouses([]); });
    return () => { active = false; };
  }, [refresh, selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId || !productId) {
      setLoading(false);
      return;
    }
    const requestedStore = selectedStoreId;
    let active = true;
    setLoading(true);
    setError(null);
    getProduct(requestedStore, productId).then((value) => {
      if (!active || activeStore.current !== requestedStore) return;
      setProduct(value);
      setForm(toForm(value));
      setStockVariantId(value.variants[0]?.id ?? '');
      dirty.current = false;
    }).catch((requestError: unknown) => {
      if (active && activeStore.current === requestedStore) setError(toSafeApiError(requestError));
    }).finally(() => {
      if (active && activeStore.current === requestedStore) setLoading(false);
    });
    return () => { active = false; };
  }, [productId, refresh, selectedStoreId]);

  const change = <K extends keyof FormState,>(key: K, value: FormState[K]) => {
    dirty.current = true;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedStoreId) return;
    setError(null);
    setSuccess(null);
    let input: ProductInput;
    try {
      input = toInput(form);
    } catch (inputError) {
      setError({ kind: 'unknown', title: 'راجع بيانات المنتج', message: (inputError as Error).message });
      return;
    }
    setSaving(true);
    try {
      if (productId) {
        const updated = await updateProduct(selectedStoreId, productId, input);
        if (activeStore.current !== selectedStoreId) return;
        setProduct(updated);
        setForm(toForm(updated));
        dirty.current = false;
        setSuccess('تم حفظ بيانات المنتج ضمن المتجر المحدد.');
      } else {
        const created = await createProduct(selectedStoreId, input);
        dirty.current = false;
        router.replace(`/dashboard/products/${created.id}`);
      }
    } catch (requestError: unknown) {
      setError(toSafeApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const addVariant = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedStoreId || !productId) return;
    setVariantBusy(true);
    setError(null);
    try {
      const price = requiredMoney(variantDraft.price, 'سعر المتغير');
      await createVariant(selectedStoreId, productId, {
        name: optional(variantDraft.name), color: optional(variantDraft.color),
        size: optional(variantDraft.size), sku: optional(variantDraft.sku),
        barcode: optional(variantDraft.barcode), priceOverride: price,
      });
      setVariantDraft({ name: '', color: '', size: '', sku: '', barcode: '', price: '' });
      setSuccess('تمت إضافة المتغير دون إنشاء مخزون ضمني.');
      setRefresh((value) => value + 1);
    } catch (requestError: unknown) {
      setError(toSafeApiError(requestError));
    } finally {
      setVariantBusy(false);
    }
  };

  const receiveStock = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedStoreId || !warehouseId || !stockVariantId) return;
    const quantity = Number(stockQuantity);
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      setError({ kind: 'unknown', title: 'الكمية غير صالحة', message: 'أدخل كمية صحيحة وموجبة.' });
      return;
    }
    setStockBusy(true);
    setError(null);
    try {
      await inventoryOperationsApi.receive(selectedStoreId, {
        warehouseId,
        productVariantId: stockVariantId,
        quantity,
        reference: `PRODUCT-${productId}`,
        note: 'استلام مخزون من شاشة إدارة المنتج',
      });
      setSuccess('تم استلام المخزون وتسجيل حركة المخزون بنجاح.');
      setRefresh((value) => value + 1);
    } catch (requestError: unknown) {
      setError(toSafeApiError(requestError));
    } finally {
      setStockBusy(false);
    }
  };

  const archive = async () => {
    if (!selectedStoreId || !productId || !window.confirm('هل تريد أرشفة هذا المنتج؟ سيختفي من واجهة المتجر.')) return;
    setSaving(true);
    try {
      await updateProduct(selectedStoreId, productId, { status: 'ARCHIVED' });
      setSuccess('تمت أرشفة المنتج وإخفاؤه من واجهة المتجر.');
      setRefresh((value) => value + 1);
    } catch (requestError: unknown) {
      setError(toSafeApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow={productId ? 'تفاصيل المنتج' : 'منتج جديد'}
        title={product?.name ?? (productId ? 'إدارة المنتج' : 'إضافة منتج')}
        description="السعر والهوية التجارية ضمن الكتالوج، والمخزون عبر عمليات المستودعات الموثقة فقط."
        actions={selectedStore ? <ScopeChip><Store className="h-3.5 w-3.5" /> {selectedStore.name}</ScopeChip> : undefined}
      />

      {storeLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" />
        : isPermissionDenied ? <PermissionDeniedState />
        : storeError ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} />
        : !selectedStoreId ? <StoreRequiredState />
        : loading ? <LoadingState mode="page" text="جاري تحميل المنتج…" />
        : (
          <div className="space-y-5">
            {storeSwitchNotice && <InlineNotice tone="warning">{storeSwitchNotice}</InlineNotice>}
            {error && <OperationalErrorState error={error} onRetry={() => productId ? setRefresh((value) => value + 1) : setError(null)} />}
            {success && <InlineNotice tone="success">{success}</InlineNotice>}

            <form onSubmit={submit} className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.7fr)]">
              <div className="space-y-5">
                <Section title="المعلومات الأساسية" description="بيانات واضحة للعميل دون محتوى HTML غير موثوق.">
                  <Field label="اسم المنتج" required><input className="amos-field" value={form.name} maxLength={160} onChange={(event) => change('name', event.target.value)} required /></Field>
                  <Field label="الوصف"><textarea className="amos-field min-h-32" value={form.description} maxLength={5000} onChange={(event) => change('description', event.target.value)} /></Field>
                  <Field label="الرابط المختصر" hint="اختياري؛ يولّده AMOS من الاسم عند تركه فارغًا."><input className="amos-field font-mono" value={form.slug} maxLength={180} onChange={(event) => change('slug', event.target.value)} /></Field>
                </Section>

                <Section title="السعر والهوية" description="العملة DZD، والقيم أعداد صحيحة لتجنب افتراضات الكسور في واجهة الإدارة.">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="السعر (دج)" required><input className="amos-field font-mono" inputMode="numeric" pattern="[0-9]+" value={form.price} onChange={(event) => change('price', event.target.value)} required /></Field>
                    <Field label="سعر المقارنة (دج)"><input className="amos-field font-mono" inputMode="numeric" pattern="[0-9]*" value={form.compareAtPrice} onChange={(event) => change('compareAtPrice', event.target.value)} /></Field>
                    <Field label="SKU"><input className="amos-field font-mono" value={form.sku} maxLength={120} onChange={(event) => change('sku', event.target.value)} /></Field>
                    <Field label="الباركود"><input className="amos-field font-mono" value={form.barcode} maxLength={120} onChange={(event) => change('barcode', event.target.value)} /></Field>
                  </div>
                </Section>

                <Section title="الصور" description="تعرض هذه الشاشة الوسائط المرتبطة والآمنة فقط.">
                  {product?.media.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{product.media.map((media) => <div key={media.id} className="relative aspect-square overflow-hidden rounded-xl border border-[rgb(var(--amos-border))]"><Image src={media.url} alt={media.altText} fill sizes="160px" className="object-cover" /></div>)}</div>
                    : <div className="flex items-center gap-3 rounded-xl border border-dashed border-[rgb(var(--amos-border))] p-4"><ImageIcon className="h-5 w-5 text-[rgb(var(--amos-text-muted))]" /><p className="amos-muted text-xs">لا توجد صور مرتبطة. رفع الوسائط من شاشة المنتج مؤجل حتى اكتمال تفويض الوسائط الدقيق.</p></div>}
                </Section>
              </div>

              <div className="space-y-5">
                <Section title="النشر" description="الحالة الظاهرة للعميل في واجهة المتجر.">
                  <select className="amos-field" value={form.status} onChange={(event) => change('status', event.target.value as ProductStatus)}>
                    <option value="DRAFT">غير ظاهر — مسودة</option>
                    <option value="ACTIVE">ظاهر في المتجر</option>
                    <option value="ARCHIVED">مؤرشف</option>
                  </select>
                  <label className="flex items-center gap-2 text-xs font-bold text-[rgb(var(--amos-text))]"><input type="checkbox" checked={form.trackInventory} onChange={(event) => change('trackInventory', event.target.checked)} /> تتبع المخزون</label>
                </Section>
                <Section title="نطاق المتجر" description="لا يمكن نقل المنتج بين المتاجر من هذا النموذج."><div className="rounded-xl border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] p-3"><p className="font-black text-[rgb(var(--amos-text))]">{selectedStore?.name}</p><p className="amos-muted mt-1 font-mono text-[10px]">{selectedStoreId}</p></div></Section>
                <div className="amos-panel flex flex-wrap gap-2 p-4">
                  <button type="submit" disabled={saving} className="amos-button-primary"><Save className="h-4 w-4" /> {saving ? 'جاري الحفظ…' : 'حفظ المنتج'}</button>
                  <Link href="/dashboard/products" className="amos-button-secondary">إلغاء</Link>
                  {productId && <button type="button" disabled={saving} onClick={() => void archive()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-300 px-4 text-xs font-black text-red-700 dark:border-red-900 dark:text-red-300"><Archive className="h-4 w-4" /> أرشفة</button>}
                </div>
              </div>
            </form>

            {product && productId && (
              <>
                <Section title="المتغيرات" description="كل متغير يحمل SKU وسعرًا مستقلين؛ الرصيد لا يُعدّل من هنا.">
                  <div className="grid gap-3 lg:grid-cols-2">{product.variants.map((variant) => <VariantEditor key={variant.id} productId={productId} storeId={selectedStoreId} variant={variant} onSaved={() => setRefresh((value) => value + 1)} onError={setError} />)}</div>
                  <form onSubmit={addVariant} className="mt-4 grid gap-3 rounded-xl border border-dashed border-[rgb(var(--amos-border))] p-4 sm:grid-cols-2 lg:grid-cols-3">
                    <input className="amos-field" placeholder="اسم المتغير، مثال: أسود / L" value={variantDraft.name} maxLength={120} onChange={(event) => setVariantDraft((value) => ({ ...value, name: event.target.value }))} />
                    <input className="amos-field" placeholder="اللون" value={variantDraft.color} maxLength={80} onChange={(event) => setVariantDraft((value) => ({ ...value, color: event.target.value }))} />
                    <input className="amos-field" placeholder="المقاس" value={variantDraft.size} maxLength={80} onChange={(event) => setVariantDraft((value) => ({ ...value, size: event.target.value }))} />
                    <input className="amos-field font-mono" placeholder="SKU" value={variantDraft.sku} maxLength={120} onChange={(event) => setVariantDraft((value) => ({ ...value, sku: event.target.value }))} />
                    <input className="amos-field font-mono" placeholder="الباركود" value={variantDraft.barcode} maxLength={120} onChange={(event) => setVariantDraft((value) => ({ ...value, barcode: event.target.value }))} />
                    <input className="amos-field font-mono" placeholder="السعر (دج)" inputMode="numeric" pattern="[0-9]+" value={variantDraft.price} onChange={(event) => setVariantDraft((value) => ({ ...value, price: event.target.value }))} required />
                    <button disabled={variantBusy} className="amos-button-secondary sm:col-span-2 lg:col-span-3"><Plus className="h-4 w-4" /> {variantBusy ? 'جاري الإضافة…' : 'إضافة متغير'}</button>
                  </form>
                </Section>

                <Section title="المخزون" description="استلام موثق في مستودع صريح عبر سجل المخزون المركزي.">
                  <div className="grid gap-3 sm:grid-cols-5">
                    <StockTile label="فعلي" value={product.stock.onHand} />
                    <StockTile label="متاح" value={product.stock.available} tone="success" />
                    <StockTile label="محجوز" value={product.stock.reserved} />
                    <StockTile label="مخصص" value={product.stock.allocated} />
                    <StockTile label="تالف" value={product.stock.damaged} tone="danger" />
                  </div>
                  {!warehouses.length ? <InlineNotice tone="warning"><span className="inline-flex items-center gap-2"><TriangleAlert className="h-4 w-4" /> يجب إنشاء مستودع قبل إضافة المخزون. <Link className="font-black underline" href="/dashboard/warehouses">إنشاء مستودع</Link></span></InlineNotice>
                    : <form onSubmit={receiveStock} className="mt-4 grid gap-3 rounded-xl border border-[rgb(var(--amos-border))] p-4 md:grid-cols-[1fr_1fr_140px_auto]">
                      <select className="amos-field" value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} required><option value="">اختر المستودع</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} · {warehouse.code}</option>)}</select>
                      <select className="amos-field" value={stockVariantId} onChange={(event) => setStockVariantId(event.target.value)} required><option value="">اختر المتغير</option>{product.variants.filter((variant) => variant.isActive).map((variant) => <option key={variant.id} value={variant.id}>{variant.name || 'المتغير الأساسي'} · {variant.sku || 'بدون SKU'}</option>)}</select>
                      <input className="amos-field font-mono" type="number" min={1} step={1} value={stockQuantity} onChange={(event) => setStockQuantity(event.target.value)} required />
                      <button disabled={stockBusy || !warehouseId || !stockVariantId} className="amos-button-primary"><PackagePlus className="h-4 w-4" /> {stockBusy ? 'جاري الاستلام…' : 'إضافة مخزون'}</button>
                    </form>}
                  <div className="mt-4 flex flex-wrap gap-2"><Link className="amos-button-secondary" href="/dashboard/inventory"><Boxes className="h-4 w-4" /> إدارة المخزون</Link><Link className="amos-button-secondary" href="/dashboard/warehouses"><Store className="h-4 w-4" /> إدارة المستودعات</Link>{product.status === 'ACTIVE' && <Link className="amos-button-secondary" target="_blank" href={`/store/${selectedStoreId}/products/${product.slug}`}>عرض في المتجر <ExternalLink className="h-4 w-4" /></Link>}</div>
                </Section>
              </>
            )}
          </div>
        )}
    </OperationsPage>
  );
}

function VariantEditor({ productId, storeId, variant, onSaved, onError }: { productId: string; storeId: string; variant: ProductVariant; onSaved: () => void; onError: (error: ReturnType<typeof toSafeApiError>) => void }) {
  const [state, setState] = useState({ name: variant.name ?? '', color: variant.color ?? '', size: variant.size ?? '', sku: variant.sku ?? '', barcode: variant.barcode ?? '', price: variant.price, isActive: variant.isActive });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await updateVariant(storeId, productId, variant.id, {
        name: optional(state.name), color: optional(state.color), size: optional(state.size),
        sku: optional(state.sku), barcode: optional(state.barcode),
        priceOverride: requiredMoney(state.price, 'سعر المتغير'), isActive: state.isActive,
      });
      onSaved();
    } catch (error) {
      onError(toSafeApiError(error));
    } finally {
      setBusy(false);
    }
  };
  return <div className="rounded-xl border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] p-4"><div className="grid gap-2 sm:grid-cols-2"><input className="amos-field" value={state.name} placeholder="اسم المتغير" onChange={(event) => setState((value) => ({ ...value, name: event.target.value }))} /><input className="amos-field font-mono" value={state.sku} placeholder="SKU" onChange={(event) => setState((value) => ({ ...value, sku: event.target.value }))} /><input className="amos-field" value={state.color} placeholder="اللون" onChange={(event) => setState((value) => ({ ...value, color: event.target.value }))} /><input className="amos-field" value={state.size} placeholder="المقاس" onChange={(event) => setState((value) => ({ ...value, size: event.target.value }))} /><input className="amos-field font-mono" value={state.price} inputMode="numeric" pattern="[0-9]+" onChange={(event) => setState((value) => ({ ...value, price: event.target.value }))} /><input className="amos-field font-mono" value={state.barcode} placeholder="الباركود" onChange={(event) => setState((value) => ({ ...value, barcode: event.target.value }))} /></div><div className="mt-3 flex items-center justify-between gap-3"><label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={state.isActive} onChange={(event) => setState((value) => ({ ...value, isActive: event.target.checked }))} /> متغير نشط</label><button type="button" disabled={busy} onClick={() => void save()} className="amos-button-secondary h-9 px-3 text-xs">{busy ? 'جاري الحفظ…' : 'حفظ المتغير'}</button></div><p className="amos-muted mt-3 text-[10px]">متاح {variant.stock.available} · محجوز {variant.stock.reserved} · مخصص {variant.stock.allocated}</p></div>;
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <section className="amos-panel p-4 sm:p-5"><div className="mb-4"><h2 className="amos-heading text-sm font-black">{title}</h2><p className="amos-muted mt-1 text-xs">{description}</p></div><div className="space-y-4">{children}</div></section>;
}
function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return <label className="block"><span className="mb-2 block text-xs font-black text-[rgb(var(--amos-text))]">{label}{required && <span className="text-red-600"> *</span>}</span>{children}{hint && <span className="amos-muted mt-1 block text-[10px]">{hint}</span>}</label>;
}
function StockTile({ label, value, tone }: { label: string; value: number; tone?: 'success' | 'danger' }) {
  const color = tone === 'success' ? 'text-emerald-700 dark:text-emerald-300' : tone === 'danger' ? 'text-red-700 dark:text-red-300' : 'text-[rgb(var(--amos-text))]';
  return <div className="rounded-xl border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] p-3"><p className="amos-muted text-[10px]">{label}</p><p className={`mt-2 font-mono text-xl font-black ${color}`}>{value}</p></div>;
}
function toForm(product: Product): FormState {
  return { name: product.name, slug: product.slug, description: product.description ?? '', status: product.status, sku: product.sku ?? '', barcode: product.barcode ?? '', price: product.price, compareAtPrice: product.compareAtPrice ?? '', costPrice: product.costPrice ?? '', weight: product.weight ?? '', trackInventory: product.trackInventory };
}
function toInput(form: FormState): ProductInput {
  return { name: form.name.trim(), slug: optional(form.slug), description: optional(form.description), status: form.status, sku: optional(form.sku), barcode: optional(form.barcode), price: requiredMoney(form.price, 'السعر'), compareAtPrice: optionalMoney(form.compareAtPrice, 'سعر المقارنة'), costPrice: optionalMoney(form.costPrice, 'سعر التكلفة'), weight: optionalDecimal(form.weight, 'الوزن'), trackInventory: form.trackInventory };
}
function requiredMoney(value: string, label: string) { const parsed = Number(value); if (!/^\d+$/.test(value.trim()) || !Number.isSafeInteger(parsed) || parsed < 0 || parsed > 999999999) throw new Error(`${label} يجب أن يكون عددًا صحيحًا غير سالب.`); return parsed; }
function optionalMoney(value: string, label: string) { return value.trim() ? requiredMoney(value, label) : undefined; }
function optionalDecimal(value: string, label: string) { if (!value.trim()) return undefined; const parsed = Number(value); if (!Number.isFinite(parsed) || parsed < 0 || parsed > 999999) throw new Error(`${label} غير صالح.`); return parsed; }
function optional(value: string) { return value.trim() || undefined; }
