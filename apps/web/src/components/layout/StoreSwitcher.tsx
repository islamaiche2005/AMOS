'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Building2, Check, ChevronDown, ExternalLink, Palette, Plus, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStoreContext } from './StoreContext';

export function StoreSwitcher() {
  const {
    stores, selectedStore, selectedStoreId, selectStore, isLoading,
    isPermissionDenied, error, retry, openCreateStore,
  } = useStoreContext();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  const label = isLoading
    ? 'تحميل المتاجر…'
    : isPermissionDenied
      ? 'الوصول مرفوض'
      : selectedStore?.name ?? (stores.length === 0 ? 'لا يوجد متجر' : 'اختر متجرًا');

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        disabled={isLoading || isPermissionDenied}
        className="amos-store-trigger"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`المتجر التشغيلي: ${label}`}
      >
        <Building2 className="h-4 w-4 shrink-0 text-brand-500" />
        <span className="min-w-0 flex-1 truncate text-start">{label}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="amos-popover absolute end-0 top-[calc(100%+0.55rem)] z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden shadow-2xl">
          <div className="border-b border-[rgb(var(--amos-border))] px-4 py-3">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">نطاق العمل</p>
            <p className="amos-muted mt-1 text-xs">كل البيانات والإجراءات ستستخدم المتجر المحدد صراحةً.</p>
          </div>

          {error ? (
            <div className="p-3">
              <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>
              {!isPermissionDenied && <button type="button" onClick={retry} className="amos-button-secondary mt-3 w-full"><RefreshCw className="h-4 w-4" />إعادة التحميل</button>}
            </div>
          ) : stores.length === 0 ? (
            <div className="p-4 text-center">
              <span className="amos-icon-tile mx-auto"><Building2 className="h-5 w-5" /></span>
              <p className="amos-heading mt-3 text-sm font-black">لا يوجد لديك متجر بعد</p>
              <p className="amos-muted mt-1 text-xs">أنشئ متجرًا داخل مساحة العمل الحالية للبدء.</p>
              <button type="button" onClick={() => { setOpen(false); openCreateStore(); }} className="amos-button-primary mt-4 w-full"><Plus className="h-4 w-4" />إنشاء متجر</button>
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto p-2" role="listbox" aria-label="المتاجر المتاحة">
              {stores.map((store) => (
                <button
                  key={store.id}
                  type="button"
                  role="option"
                  aria-selected={store.id === selectedStoreId}
                  onClick={() => { selectStore(store.id); setOpen(false); }}
                  className={cn('amos-store-option', store.id === selectedStoreId && 'is-selected')}
                >
                  <span className="min-w-0 flex-1"><span className="block truncate font-bold">{store.name}</span><span className="amos-muted font-data mt-0.5 block truncate text-[10px]">{store.slug}</span></span>
                  {store.id === selectedStoreId && <Check className="h-4 w-4 shrink-0 text-brand-500" />}
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-1 border-t border-[rgb(var(--amos-border))] p-2">
            {selectedStoreId && <>
              <Link href="/dashboard/storefront-theme" onClick={() => setOpen(false)} className="amos-popover-action"><Palette className="h-4 w-4" />تخصيص المتجر</Link>
              <Link href={`/store/${selectedStoreId}`} target="_blank" onClick={() => setOpen(false)} className="amos-popover-action"><ExternalLink className="h-4 w-4" />عرض المتجر</Link>
            </>}
            <button type="button" onClick={() => { setOpen(false); openCreateStore(); }} className="amos-popover-action"><Plus className="h-4 w-4" />إنشاء متجر آخر</button>
          </div>
        </div>
      )}
    </div>
  );
}
