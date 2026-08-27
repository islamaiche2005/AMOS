'use client';

import { Menu, Moon, ShieldCheck, Sun } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { DASHBOARD_ROUTE_LABELS, NAVIGATION_LINKS } from '@/lib/design-system';
import { useAuth } from '@/providers/auth-provider';
import { useAppearance } from '@/providers/appearance-provider';
import { useSidebar } from './SidebarContext';
import { StoreSwitcher } from './StoreSwitcher';

function pageLabel(pathname: string) {
  const exact = DASHBOARD_ROUTE_LABELS[pathname];
  if (exact) return exact;
  return NAVIGATION_LINKS.find((link) => link.href !== '/dashboard' && pathname.startsWith(link.href))?.name ?? 'مساحة العمل';
}

export function TopNav() {
  const pathname = usePathname();
  const { toggleMobile } = useSidebar();
  const { user, tenant } = useAuth();
  const { appearance, toggleAppearance } = useAppearance();

  return (
    <header className="amos-topbar sticky top-0 z-30 flex h-[68px] items-center px-4 backdrop-blur-xl md:px-6">
      <div className="flex w-full min-w-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={toggleMobile} className="amos-icon-button lg:hidden" aria-label="فتح قائمة التنقل"><Menu className="h-5 w-5" /></button>
          <div className="min-w-0">
            <p className="amos-heading truncate text-sm font-extrabold">{pageLabel(pathname)}</p>
            <div className="amos-muted mt-1 hidden items-center gap-2 text-[11px] sm:flex">
              <span className="truncate">{tenant?.name || 'نطاق المستأجر'}</span>
              <span className="h-1 w-1 rounded-full bg-[rgb(var(--amos-border-strong))]" />
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><ShieldCheck className="h-3 w-3" />جلسة محمية</span>
            </div>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <StoreSwitcher />
          <button type="button" onClick={toggleAppearance} className="amos-icon-button" aria-label={appearance === 'dark' ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'} title={appearance === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}>{appearance === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
          <div className="hidden h-9 items-center gap-2 border-s border-[rgb(var(--amos-border))] ps-3 md:flex">
            <span className="grid h-8 w-8 place-items-center rounded-full border border-brand-500/30 bg-brand-500/10 text-[11px] font-black text-brand-600 dark:text-brand-200">{`${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}` || 'A'}</span>
            <span className="amos-muted max-w-32 truncate text-xs font-semibold">{user?.firstName || user?.email || 'AMOS'}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
