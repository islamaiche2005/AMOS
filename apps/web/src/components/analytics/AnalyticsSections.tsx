import React from 'react';
import { StatCard } from '@/components/ui/StatCard';
import { SimpleLineChart, SimpleBarChart, SimplePieChart } from './AnalyticsCharts';
import type { AnalyticsData } from '@/lib/api/analytics';

const fmt = (n: number) => n.toLocaleString('fr-DZ');

export function SalesAnalytics({ data }: { data: AnalyticsData['sales'] }) {
  return (
    <div className="space-y-4">
      <h3 className="text-xl font-semibold text-surface-900 dark:text-surface-50 border-b pb-2">المبيعات</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard title="إجمالي الإيرادات" value={`${fmt(data.revenue)} د.ج`} icon={<span className="text-xl">💰</span>} />
        {data.previousRevenue !== undefined && (
          <StatCard
            title="الإيرادات السابقة"
            value={`${fmt(data.previousRevenue)} د.ج`}
            icon={<span className="text-xl">📅</span>}
          />
        )}
      </div>
      <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
        <h4 className="text-sm font-medium text-surface-500 mb-4">نمو الإيرادات</h4>
        <SimpleLineChart data={data.revenueSeries} dataKey="value" name="الإيرادات" color="#3b82f6" />
      </div>
    </div>
  );
}

export function OrdersAnalytics({ data }: { data: AnalyticsData['orders'] }) {
  return (
    <div className="space-y-4">
      <h3 className="text-xl font-semibold text-surface-900 dark:text-surface-50 border-b pb-2">الطلبات</h3>
      <div className="grid gap-4 sm:grid-cols-1">
        <StatCard title="إجمالي الطلبات" value={data.total} icon={<span className="text-xl">🛒</span>} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
          <h4 className="text-sm font-medium text-surface-500 mb-4">الطلبات حسب التاريخ</h4>
          <SimpleLineChart data={data.series} dataKey="value" name="الطلبات" color="#8b5cf6" />
        </div>
        <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
          <h4 className="text-sm font-medium text-surface-500 mb-4">حالة الطلبات</h4>
          <SimplePieChart data={data.byStatus} nameKey="status" dataKey="count" />
        </div>
      </div>
    </div>
  );
}

export function CustomersAnalytics({ data }: { data: AnalyticsData['customers'] }) {
  return (
    <div className="space-y-4">
      <h3 className="text-xl font-semibold text-surface-900 dark:text-surface-50 border-b pb-2">العملاء</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard title="عملاء جدد" value={data.new} icon={<span className="text-xl">🆕</span>} />
        <StatCard title="عملاء عائدون" value={data.returning} icon={<span className="text-xl">🔄</span>} />
      </div>
      <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
        <h4 className="text-sm font-medium text-surface-500 mb-4">تسجيل العملاء</h4>
        <SimpleLineChart data={data.growthSeries} dataKey="value" name="العملاء" color="#ec4899" />
      </div>
    </div>
  );
}

export function ProductsAnalytics({ data }: { data: AnalyticsData['products'] }) {
  return (
    <div className="space-y-4">
      <h3 className="text-xl font-semibold text-surface-900 dark:text-surface-50 border-b pb-2">المنتجات</h3>
      <div className="grid gap-4 sm:grid-cols-1">
        <StatCard title="منتجات منخفضة المخزون" value={data.lowStock} icon={<span className="text-xl">⚠️</span>} className={data.lowStock > 0 ? "border-yellow-200" : ""} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
          <h4 className="text-sm font-medium text-surface-500 mb-4">المنتجات الأكثر مبيعاً</h4>
          <SimpleBarChart data={data.topSelling} dataKey="quantity" name="الكمية" color="#10b981" />
        </div>
        <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
          <h4 className="text-sm font-medium text-surface-500 mb-4">المنتجات الأقل مبيعاً</h4>
          <SimpleBarChart data={data.worstSelling} dataKey="quantity" name="الكمية" color="#ef4444" />
        </div>
      </div>
    </div>
  );
}

export function ShippingAnalytics({ data }: { data: AnalyticsData['shipping'] }) {
  return (
    <div className="space-y-4">
      <h3 className="text-xl font-semibold text-surface-900 dark:text-surface-50 border-b pb-2">الشحن</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard title="نسبة التوصيل" value={`${data.deliveryRate}%`} icon={<span className="text-xl">✅</span>} />
        <StatCard title="نسبة الإرجاع" value={`${data.returnRate}%`} icon={<span className="text-xl">↩️</span>} className={data.returnRate > 10 ? "border-red-200" : ""} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
          <h4 className="text-sm font-medium text-surface-500 mb-4">حالة الشحنات</h4>
          <SimplePieChart data={data.byStatus} nameKey="status" dataKey="count" />
        </div>
        <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
          <h4 className="text-sm font-medium text-surface-500 mb-4">الأداء حسب الولاية</h4>
          <SimpleBarChart data={data.byWilaya} dataKey="count" name="الشحنات" xAxisKey="wilaya" color="#64748b" />
        </div>
        <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
          <h4 className="text-sm font-medium text-surface-500 mb-4">شركات التوصيل</h4>
          <SimpleBarChart data={data.byCompany} dataKey="count" name="الشحنات" xAxisKey="company" color="#f59e0b" />
        </div>
      </div>
    </div>
  );
}

export function FinanceAnalytics({ data }: { data: AnalyticsData['finance'] }) {
  return (
    <div className="space-y-4">
      <h3 className="text-xl font-semibold text-surface-900 dark:text-surface-50 border-b pb-2">المالية</h3>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
          <h4 className="text-sm font-medium text-surface-500 mb-4">المصاريف</h4>
          <SimpleLineChart data={data.expenseTrend} dataKey="value" name="المصاريف" color="#ef4444" />
        </div>
        <div className="bg-white dark:bg-surface-900 p-5 rounded-xl border border-surface-100 dark:border-surface-800">
          <h4 className="text-sm font-medium text-surface-500 mb-4">الأرباح</h4>
          <SimpleLineChart data={data.profitTrend} dataKey="value" name="الربح" color="#10b981" />
        </div>
      </div>
    </div>
  );
}
