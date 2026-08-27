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
    <aside className="flex h-dvh w-full flex-col border-s border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface))]">
      <div className={cn('flex h-[68px] shrink-0 items-center border-b border-[rgb(var(--amos-border))] px-4', isCollapsed ? 'lg:justify-center' : 'justify-between')}>
        <Link href="/dashboard" className="flex min-w-0 items-center gap-3" onClick={closeMobile}>
          <span className="grid h-9 w-9 shrink-0 place-items-center border border-brand-500/40 bg-brand-500/10 font-mono text-sm font-black tracking-tight text-brand-300">
            A
          </span>
          <span className={cn('min-w-0 leading-none', isCollapsed && 'lg:hidden')}>
            <span className="amos-heading block text-sm font-black tracking-[0.24em]">AMOS</span>
            <span className="amos-muted mt-1.5 block text-[10px] font-semibold tracking-[0.18em]">OPERATIONS</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={closeMobile}
          className="amos-icon-button lg:hidden"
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
                      ? 'border-brand-500/20 bg-brand-500/10 text-brand-700 dark:text-white'
                      : 'amos-muted hover:border-[rgb(var(--amos-border))] hover:bg-[rgb(var(--amos-surface-elevated))] hover:text-[rgb(var(--amos-foreground))]',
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

      <div className="shrink-0 border-t border-[rgb(var(--amos-border))] p-3">
        <div className={cn('flex items-center gap-3 px-2 py-2', isCollapsed && 'lg:justify-center lg:px-0')}>
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] text-xs font-black text-[rgb(var(--amos-foreground))]">
            {initials(user?.firstName, user?.lastName)}
          </div>
          <div className={cn('min-w-0 flex-1', isCollapsed && 'lg:hidden')}>
            <p className="amos-heading truncate text-xs font-bold">
              {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'حساب AMOS'}
            </p>
            <p className="amos-muted mt-1 truncate text-[11px]">{tenant?.name || user?.email || '—'}</p>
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
          className="amos-button-secondary mt-2 hidden h-9 w-full text-xs lg:flex"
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
