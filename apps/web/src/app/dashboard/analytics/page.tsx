import { cookies } from 'next/headers';
import { AnalyticsDateFilter } from '@/components/analytics/AnalyticsDateFilter';
import {
  SalesAnalytics,
  OrdersAnalytics,
  CustomersAnalytics,
  ProductsAnalytics,
  ShippingAnalytics,
  FinanceAnalytics
} from '@/components/analytics/AnalyticsSections';
import type { AnalyticsData } from '@/lib/api/analytics';

async function fetchAnalyticsData(range: string, customStart?: string, customEnd?: string): Promise<AnalyticsData | null> {
  try {
    const cookieStore = cookies();
    const allCookies = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join('; ');
    const tenantCookie = cookieStore.get('amos-tenant-id');

    const headers: Record<string, string> = { Cookie: allCookies };
    if (tenantCookie) {
      headers['X-Tenant-Id'] = tenantCookie.value;
    }

    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
    let url = `${baseUrl}/analytics/dashboard?range=${range}`;
    if (range === 'custom' && customStart && customEnd) {
      url += `&startDate=${customStart}&endDate=${customEnd}`;
    }

    const res = await fetch(url, { headers, cache: 'no-store' });

    if (!res.ok) return null;
    const json = await res.json();
    return json.data || json;
  } catch {
    return null;
  }
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: { range?: string; startDate?: string; endDate?: string };
}) {
  const range = searchParams.range || '30d';
  const data = await fetchAnalyticsData(range, searchParams.startDate, searchParams.endDate);

  if (!data) {
    return (
      <div className="space-y-6 animate-fade-in p-6 md:p-8 max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-surface-900 dark:text-surface-50">التحليلات</h2>
            <p className="mt-2 text-surface-500">تعذر تحميل بيانات التحليلات. يرجى المحاولة مرة أخرى.</p>
          </div>
          <AnalyticsDateFilter />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in p-6 md:p-8 max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-surface-900 dark:text-surface-50">التحليلات</h2>
          <p className="mt-1 text-surface-500">تحليل الأداء واتخاذ القرارات المدعومة بالبيانات</p>
        </div>
        <AnalyticsDateFilter />
      </div>

      <div className="grid gap-8">
        <SalesAnalytics data={data.sales} />
        <OrdersAnalytics data={data.orders} />
        <div className="grid gap-8 lg:grid-cols-2">
          <CustomersAnalytics data={data.customers} />
          <FinanceAnalytics data={data.finance} />
        </div>
        <ProductsAnalytics data={data.products} />
        <ShippingAnalytics data={data.shipping} />
      </div>
    </div>
  );
}
