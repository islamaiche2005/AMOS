import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Dashboard',
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-surface-50 dark:bg-surface-950">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 right-0 z-30 hidden w-[var(--sidebar-width)] border-l border-surface-200 bg-white dark:border-surface-700 dark:bg-surface-900 lg:block">
        <div className="flex h-[var(--header-height)] items-center border-b border-surface-200 px-6 dark:border-surface-700">
          <h2 className="text-xl font-bold text-brand-600">AMOS</h2>
        </div>
        <nav className="scrollbar-thin space-y-1 overflow-y-auto p-4">
          <Link href="/" className="amos-nav-item">
            <span>🏠</span>
            <span>لوحة التحكم</span>
          </Link>
          <Link href="/stores" className="amos-nav-item">
            <span>🏪</span>
            <span>المتاجر</span>
          </Link>
          <Link href="/products" className="amos-nav-item">
            <span>📦</span>
            <span>المنتجات</span>
          </Link>
          <Link href="/orders" className="amos-nav-item active">
            <span>🛒</span>
            <span>الطلبات</span>
          </Link>
          <Link href="/shipping" className="amos-nav-item">
            <span>🚚</span>
            <span>التوصيل</span>
          </Link>
          <Link href="/analytics" className="amos-nav-item">
            <span>📊</span>
            <span>التحليلات</span>
          </Link>
          <Link href="/settings" className="amos-nav-item">
            <span>⚙️</span>
            <span>الإعدادات</span>
          </Link>
        </nav>
      </aside>

      {/* Main content area */}
      <div className="flex flex-1 flex-col lg:mr-[var(--sidebar-width)]">
        {/* Header */}
        <header className="sticky top-0 z-20 flex h-[var(--header-height)] items-center justify-between border-b border-surface-200 bg-white/80 px-6 backdrop-blur-md dark:border-surface-700 dark:bg-surface-900/80">
          <div className="flex items-center gap-4">
            <button className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 lg:hidden">
              <span className="text-xl">☰</span>
            </button>
            <h1 className="text-lg font-semibold text-surface-900 dark:text-surface-50">
              لوحة التحكم
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 text-surface-500 hover:bg-surface-100">
              <span className="text-xl">🔔</span>
            </button>
            <div className="h-9 w-9 rounded-full bg-brand-100 flex items-center justify-center text-sm font-bold text-brand-700">
              A
            </div>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
