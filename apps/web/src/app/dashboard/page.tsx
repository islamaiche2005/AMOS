import { cookies } from 'next/headers';
import { DashboardKPICards } from '@/components/dashboard/DashboardKPICards';
import { DashboardFinanceCards } from '@/components/dashboard/DashboardFinanceCards';
import { DashboardCustomerCards } from '@/components/dashboard/DashboardCustomerCards';
import { DashboardProductCards } from '@/components/dashboard/DashboardProductCards';
import { DashboardShippingCards } from '@/components/dashboard/DashboardShippingCards';
import LatestOrdersTable from '@/components/dashboard/LatestOrdersTable';
import TopWilayasTable from '@/components/dashboard/TopWilayasTable';
import type { DashboardOverview } from '@/lib/api/dashboard';

async function fetchDashboardData(): Promise<DashboardOverview | null> {
  try {
    const cookieStore = cookies();
    const allCookies = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join('; ');
    const tenantCookie = cookieStore.get('amos-tenant-id');

    const headers: Record<string, string> = { Cookie: allCookies };
    if (tenantCookie) {
      headers['X-Tenant-Id'] = tenantCookie.value;
    }

    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
    const res = await fetch(`${baseUrl}/dashboard/overview`, {
      headers,
      cache: 'no-store',
    });

    if (!res.ok) return null;
    const json = await res.json();
    // Unwrap NestJS { data, timestamp } envelope if present
    return json.data || json;
  } catch {
    return null;
  }
}

export default async function DashboardPage() {
  const data = await fetchDashboardData();

  if (!data) {
    return (
      <div className="space-y-6 animate-fade-in p-6 md:p-8 max-w-7xl">
        <div>
          <h2 className="text-2xl font-bold text-surface-900 dark:text-surface-50">لوحة التحكم</h2>
          <p className="mt-2 text-surface-500">تعذر تحميل بيانات لوحة التحكم. يرجى المحاولة مرة أخرى.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in p-6 md:p-8 max-w-7xl">
      <div>
        <h2 className="text-2xl font-bold text-surface-900 dark:text-surface-50">لوحة التحكم</h2>
        <p className="mt-1 text-surface-500">نظرة عامة على عمليات التجارة الإلكترونية الخاصة بك</p>
      </div>

      {/* KPI Cards — 8 order status cards */}
      <DashboardKPICards orders={data.orders} />

      {/* Finance + Customers side by side */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardFinanceCards finance={data.finance} />
        <DashboardCustomerCards customers={data.customers} />
      </div>

      {/* Products + Shipping side by side */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardProductCards products={data.products} />
        <DashboardShippingCards shipping={data.shipping} />
      </div>

      {/* Latest Orders + Top Wilayas tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <LatestOrdersTable orders={data.latestOrders} />
        <TopWilayasTable wilayas={data.topWilayas} />
      </div>
    </div>
  );
}
