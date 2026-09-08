'use client';

import Image from 'next/image';
import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { ExternalLink, Package, PackagePlus, Search, Store, TriangleAlert } from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { Product, ProductListResponse, ProductStatus, getProducts } from '@/lib/api/products';
import { toSafeApiError } from '@/lib/safe-api-error';
import {
  OperationalErrorState,
  OperationsHeader,
  OperationsPage,
  PermissionDeniedState,
  ScopeChip,
  StoreRequiredState,
} from '@/components/operations/OperationsPrimitives';
import { ProductStatusBadge } from './ProductStatusBadge';

const initialData: ProductListResponse = {
  items: [],
  meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
  summary: { total: 0, active: 0, draft: 0, archived: 0, lowStock: 0 },
};

export function ProductCatalog() {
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
  const [data, setData] = useState<ProductListResponse>(initialData);
  const [dataStoreId, setDataStoreId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProductStatus | ''>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ReturnType<typeof toSafeApiError> | null>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    setData(initialData);
    setDataStoreId(null);
    setPage(1);
    setDraftSearch('');
    setSearch('');
    setStatus('');
    setError(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) return;
    const requestedStore = selectedStoreId;
    let active = true;
    setLoading(true);
    setError(null);
    getProducts(requestedStore, {
      page,
      limit: 20,
      search: search || undefined,
      status: status || undefined,
    }).then((response) => {
      if (!active || activeStore.current !== requestedStore) return;
      setData(response);
      setDataStoreId(requestedStore);
    }).catch((requestError: unknown) => {
      if (active && activeStore.current === requestedStore) setError(toSafeApiError(requestError));
    }).finally(() => {
      if (active && activeStore.current === requestedStore) setLoading(false);
    });
    return () => { active = false; };
  }, [page, refresh, search, selectedStoreId, status]);

  const visible = dataStoreId === selectedStoreId ? data : initialData;
  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(draftSearch.trim());
  };

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="الكتالوج"
        title="المنتجات"
        description="أدر المنتجات والمتغيرات والأسعار ضمن المتجر المحدد، ثم أضف المخزون من مستودع صريح."
        actions={selectedStore ? (
          <div className="flex flex-wrap items-center gap-2">
            <ScopeChip>{selectedStore.name}</ScopeChip>
            <Link href="/dashboard/products/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-xs font-black text-white transition hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
              <PackagePlus className="h-4 w-4" /> إضافة منتج
            </Link>
          </div>
        ) : undefined}
      />

      {storeLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" />
        : isPermissionDenied ? <PermissionDeniedState />
        : storeError ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} />
        : !selectedStoreId ? <StoreRequiredState />
        : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <Metric label="كل المنتجات" value={visible.summary.total} icon={<Package className="h-4 w-4" />} />
              <Metric label="ظاهرة في المتجر" value={visible.summary.active} />
              <Metric label="مسودات" value={visible.summary.draft} />
              <Metric label="مؤرشفة" value={visible.summary.archived} />
              <Metric label="تنبيه مخزون" value={visible.summary.lowStock} tone="warning" />
            </div>

            <form onSubmit={submitSearch} className="amos-panel grid gap-3 p-3 md:grid-cols-[minmax(220px,1fr)_190px_auto]">
              <label className="relative">
                <Search className="pointer-events-none absolute end-3 top-3 h-4 w-4 text-[rgb(var(--amos-text-muted))]" />
                <input className="amos-field pe-10" value={draftSearch} maxLength={100} onChange={(event) => setDraftSearch(event.target.value)} placeholder="ابحث بالاسم أو SKU أو الباركود" />
              </label>
              <select className="amos-field" value={status} onChange={(event) => { setStatus(event.target.value as ProductStatus | ''); setPage(1); }}>
                <option value="">كل الحالات</option>
                <option value="ACTIVE">ظاهر في المتجر</option>
                <option value="DRAFT">مسودة</option>
                <option value="ARCHIVED">مؤرشف</option>
              </select>
              <button type="submit" className="h-10 rounded-lg border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] px-4 text-xs font-black text-[rgb(var(--amos-text))] transition hover:border-brand-500">بحث</button>
            </form>

            {error ? <OperationalErrorState error={error} onRetry={() => setRefresh((value) => value + 1)} />
              : loading && dataStoreId !== selectedStoreId ? <LoadingState text="جاري تحميل منتجات المتجر…" />
              : visible.items.length === 0 ? (
                <EmptyState
                  title="لا توجد منتجات في هذا المتجر بعد"
                  description="ابدأ بإضافة منتج، ثم حدد السعر والمخزون وانشره في واجهة المتجر."
                  icon={<PackagePlus className="h-7 w-7 text-brand-500" />}
                  primaryAction={{ label: 'إضافة أول منتج', href: '/dashboard/products/new' }}
                  className="amos-panel min-h-72 border-solid"
                />
              ) : (
                <div className="amos-panel overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[860px] text-right text-xs">
                      <thead className="border-b border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] text-[rgb(var(--amos-text-muted))]">
                        <tr><th className="px-4 py-3">المنتج</th><th className="px-4 py-3">الحالة</th><th className="px-4 py-3">المتغيرات</th><th className="px-4 py-3">السعر</th><th className="px-4 py-3">المخزون الموثق</th><th className="px-4 py-3">الإجراءات</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[rgb(var(--amos-border))]">
                        {visible.items.map((product) => <ProductRow key={product.id} product={product} />)}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex items-center justify-between border-t border-[rgb(var(--amos-border))] px-4 py-3">
                    <span className="amos-muted">صفحة {visible.meta.page} من {Math.max(visible.meta.totalPages, 1)}</span>
                    <div className="flex gap-2">
                      <button className="amos-button-secondary h-9 px-3 text-xs" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>السابق</button>
                      <button className="amos-button-secondary h-9 px-3 text-xs" disabled={page >= visible.meta.totalPages || loading} onClick={() => setPage((value) => value + 1)}>التالي</button>
                    </div>
                  </div>
                </div>
              )}
          </div>
        )}
    </OperationsPage>
  );
}

function ProductRow({ product }: { product: Product }) {
  const price = product.priceSummary.min === product.priceSummary.max
    ? formatDzd(product.priceSummary.min)
    : `${formatDzd(product.priceSummary.min)} – ${formatDzd(product.priceSummary.max)}`;
  return (
    <tr className="bg-[rgb(var(--amos-surface))] text-[rgb(var(--amos-text))] transition hover:bg-[rgb(var(--amos-surface-elevated))]">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))]">
            {product.media[0]?.url ? <Image src={product.media[0].url} alt={product.media[0].altText} fill sizes="44px" className="object-cover" /> : <Package className="h-5 w-5 text-[rgb(var(--amos-text-muted))]" />}
          </div>
          <div><Link href={`/dashboard/products/${product.id}`} className="font-black hover:text-brand-600 dark:hover:text-brand-300">{product.name}</Link><p className="amos-muted mt-1 font-mono text-[10px]">{product.sku || product.slug}</p></div>
        </div>
      </td>
      <td className="px-4 py-3"><ProductStatusBadge status={product.status} /></td>
      <td className="px-4 py-3 font-mono font-bold">{product.variantCount}</td>
      <td className="px-4 py-3 font-mono font-bold">{price}</td>
      <td className="px-4 py-3"><div className="font-mono font-black text-emerald-700 dark:text-emerald-300">{product.stock.available} متاح</div><div className="amos-muted mt-1">{product.stock.onHand} فعلي · {product.stock.reserved} محجوز · {product.stock.allocated} مخصص</div></td>
      <td className="px-4 py-3"><div className="flex flex-wrap gap-2"><Link className="amos-button-secondary h-8 px-3 text-[11px]" href={`/dashboard/products/${product.id}`}>إدارة</Link>{product.status === 'ACTIVE' && <Link className="inline-flex h-8 items-center gap-1 rounded-lg border border-[rgb(var(--amos-border))] px-3 text-[11px] font-bold hover:border-brand-500" href={`/store/${product.storeId}/products/${product.slug}`} target="_blank">المتجر <ExternalLink className="h-3 w-3" /></Link>}</div></td>
    </tr>
  );
}

function Metric({ label, value, icon, tone }: { label: string; value: number; icon?: React.ReactNode; tone?: 'warning' }) {
  return <div className="amos-panel p-4"><div className="flex items-center justify-between"><p className="amos-muted text-[11px] font-bold">{label}</p>{icon ?? (tone === 'warning' ? <TriangleAlert className="h-4 w-4 text-amber-600 dark:text-amber-300" /> : <Store className="h-4 w-4 text-brand-600 dark:text-brand-300" />)}</div><p className="amos-heading mt-2 font-mono text-2xl font-black">{value}</p></div>;
}

function formatDzd(value: string) {
  return `${new Intl.NumberFormat('ar-DZ').format(Number(value))} دج`;
}
