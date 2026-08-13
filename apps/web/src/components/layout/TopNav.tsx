'use client';

import { Building2, ChevronDown, Menu, RefreshCw, ShieldCheck } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { DASHBOARD_ROUTE_LABELS, NAVIGATION_LINKS } from '@/lib/design-system';
import { useAuth } from '@/providers/auth-provider';
import { useSidebar } from './SidebarContext';
import { useStoreContext } from './StoreContext';

function pageLabel(pathname: string) {
  const exact = DASHBOARD_ROUTE_LABELS[pathname];
  if (exact) return exact;
  return NAVIGATION_LINKS.find((link) => link.href !== '/dashboard' && pathname.startsWith(link.href))?.name ?? 'مساحة العمل';
}

export function TopNav() {
  const pathname = usePathname();
  const { toggleMobile } = useSidebar();
  const { user, tenant } = useAuth();
  const { stores, selectedStoreId, selectStore, isLoading, isPermissionDenied, error, retry } = useStoreContext();

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center border-b border-surface-800 bg-[#070a0e]/95 px-4 backdrop-blur-xl md:px-6">
      <div className="flex w-full min-w-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={toggleMobile}
            className="grid h-9 w-9 shrink-0 place-items-center border border-surface-800 text-surface-300 transition hover:border-surface-700 hover:bg-surface-900 hover:text-white lg:hidden"
            aria-label="فتح قائمة التنقل"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-surface-100">{pageLabel(pathname)}</p>
            <div className="mt-1 hidden items-center gap-2 text-[11px] text-surface-500 sm:flex">
              <span className="truncate">{tenant?.name || 'نطاق المستأجر'}</span>
              <span className="h-1 w-1 rounded-full bg-surface-700" />
              <span className="inline-flex items-center gap-1 text-emerald-400/80">
                <ShieldCheck className="h-3 w-3" /> جلسة محمية
              </span>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <label className="relative flex min-w-0 items-center">
            <span className="sr-only">المتجر التشغيلي</span>
            <Building2 className="pointer-events-none absolute end-3 h-4 w-4 text-surface-500" />
            <select
              value={selectedStoreId ?? ''}
              onChange={(event) => selectStore(event.target.value || null)}
              disabled={isLoading || isPermissionDenied}
              className="h-10 w-[152px] appearance-none border border-surface-800 bg-surface-900 pe-10 ps-8 text-xs font-bold text-surface-200 outline-none transition hover:border-surface-700 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 disabled:cursor-not-allowed disabled:opacity-60 sm:w-[220px]"
            >
              <option value="">{isLoading ? 'تحميل المتاجر…' : isPermissionDenied ? 'الوصول مرفوض' : error ? 'تعذر تحميل المتاجر' : 'اختر متجرًا'}</option>
              {stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute start-3 h-3.5 w-3.5 text-surface-500" />
          </label>
          {error && !isPermissionDenied && (
            <button type="button" onClick={retry} className="grid h-10 w-10 shrink-0 place-items-center border border-surface-800 text-surface-400 transition hover:text-white" aria-label="إعادة تحميل المتاجر" title="إعادة تحميل المتاجر">
              <RefreshCw className="h-4 w-4" />
            </button>
          )}

          <div className="hidden h-9 items-center gap-2 border-s border-surface-800 ps-3 md:flex">
            <span className="grid h-8 w-8 place-items-center rounded-full border border-brand-500/30 bg-brand-500/10 text-[11px] font-black text-brand-200">
              {`${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}` || 'A'}
            </span>
            <span className="max-w-32 truncate text-xs font-semibold text-surface-300">
              {user?.firstName || user?.email || 'AMOS'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
