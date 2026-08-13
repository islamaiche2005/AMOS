'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, LogOut, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { DESIGN_SYSTEM, NAVIGATION_LINKS } from '@/lib/design-system';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { useSidebar } from './SidebarContext';

function initials(firstName?: string, lastName?: string) {
  const value = `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.trim();
  return value || 'A';
}

export function Sidebar() {
  const pathname = usePathname();
  const { user, tenant, logout } = useAuth();
  const { isCollapsed, toggleCollapsed, closeMobile } = useSidebar();

  return (
    <aside className="flex h-dvh w-full flex-col border-s border-surface-800 bg-[#080b10]">
      <div className={cn('flex h-[68px] shrink-0 items-center border-b border-surface-800 px-4', isCollapsed ? 'lg:justify-center' : 'justify-between')}>
        <Link href="/dashboard" className="flex min-w-0 items-center gap-3" onClick={closeMobile}>
          <span className="grid h-9 w-9 shrink-0 place-items-center border border-brand-500/40 bg-brand-500/10 font-mono text-sm font-black tracking-tight text-brand-300">
            A
          </span>
          <span className={cn('min-w-0 leading-none', isCollapsed && 'lg:hidden')}>
            <span className="block text-sm font-black tracking-[0.24em] text-white">AMOS</span>
            <span className="mt-1.5 block text-[10px] font-semibold tracking-[0.18em] text-surface-500">OPERATIONS</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={closeMobile}
          className="grid h-9 w-9 place-items-center text-surface-400 transition hover:bg-surface-800 hover:text-white lg:hidden"
          aria-label="إغلاق القائمة"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4" aria-label="التنقل الرئيسي">
        <p className={cn('mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-surface-600', isCollapsed && 'lg:sr-only')}>
          مساحة العمل
        </p>
        <ul className="space-y-1">
          {NAVIGATION_LINKS.map((link) => {
            const isActive = link.href === '/dashboard'
              ? pathname === link.href
              : pathname.startsWith(link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={closeMobile}
                  title={isCollapsed ? link.name : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'group relative flex min-h-10 items-center gap-3 border border-transparent px-3 text-sm font-semibold transition-colors',
                    isActive
                      ? 'border-brand-500/20 bg-brand-500/10 text-white'
                      : 'text-surface-400 hover:border-surface-800 hover:bg-surface-900 hover:text-surface-100',
                    isCollapsed && 'lg:justify-center lg:px-0',
                  )}
                >
                  <span className={cn('absolute inset-y-2 end-0 w-0.5 bg-brand-400 transition-opacity', isActive ? 'opacity-100' : 'opacity-0')} />
                  <link.icon className={cn('h-[18px] w-[18px] shrink-0', isActive ? 'text-brand-300' : 'text-surface-500 group-hover:text-surface-300')} />
                  <span className={cn('truncate', isCollapsed && 'lg:hidden')}>{link.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-surface-800 p-3">
        <div className={cn('flex items-center gap-3 px-2 py-2', isCollapsed && 'lg:justify-center lg:px-0')}>
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-surface-700 bg-surface-900 text-xs font-black text-surface-200">
            {initials(user?.firstName, user?.lastName)}
          </div>
          <div className={cn('min-w-0 flex-1', isCollapsed && 'lg:hidden')}>
            <p className="truncate text-xs font-bold text-surface-100">
              {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'حساب AMOS'}
            </p>
            <p className="mt-1 truncate text-[11px] text-surface-500">{tenant?.name || user?.email || '—'}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            title="تسجيل الخروج"
            className={cn('grid h-8 w-8 shrink-0 place-items-center text-surface-500 transition hover:bg-red-500/10 hover:text-red-300', isCollapsed && 'lg:hidden')}
            aria-label="تسجيل الخروج"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleCollapsed}
          className="mt-2 hidden h-9 w-full items-center justify-center gap-2 border border-surface-800 bg-surface-900/60 text-xs font-bold text-surface-400 transition hover:border-surface-700 hover:text-white lg:flex"
          aria-label={isCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
          title={isCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
        >
          {isCollapsed ? <PanelRightOpen className="h-4 w-4 rtl-mirror" /> : <PanelRightClose className="h-4 w-4 rtl-mirror" />}
          {!isCollapsed && <span>طي القائمة</span>}
        </button>
      </div>
    </aside>
  );
}
