'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BarChart2, Settings } from 'lucide-react';
import { AnalyticsDateFilter } from '@/components/analytics/AnalyticsDateFilter';
import { useStoreContext } from '@/components/layout/StoreContext';
import { CampaignPerformanceTable } from '@/components/marketing/CampaignPerformanceTable';
import {
  PlatformComparisonChart,
  RoasTrendChart,
  SpendVsRevenueChart,
} from '@/components/marketing/MarketingCharts';
import { MarketingKPIs } from '@/components/marketing/MarketingKPIs';
import { MarketingAnalyticsData, marketingApi } from '@/lib/api/marketing';

function MarketingDashboardContent() {
  const searchParams = useSearchParams();
  const { selectedStoreId, isLoading: isStoreLoading } = useStoreContext();
  const [data, setData] = useState<MarketingAnalyticsData | null>(null);
  const [loadedStoreId, setLoadedStoreId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const range = searchParams.get('range') || '30d';
  const startDate = searchParams.get('startDate') || undefined;
  const endDate = searchParams.get('endDate') || undefined;

  useEffect(() => {
    setData(null);
    setLoadedStoreId(null);
    if (!selectedStoreId) return;
    let active = true;
    setIsLoading(true);
    marketingApi.getAnalytics(selectedStoreId, {
      range,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    })
      .then((result) => {
        if (!active) return;
        setData(result);
        setLoadedStoreId(selectedStoreId);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [endDate, range, selectedStoreId, startDate]);

  if (isStoreLoading || isLoading) {
    return <div className="h-[400px] flex items-center justify-center border rounded-md bg-slate-50">Loading Marketing Data...</div>;
  }
  if (!selectedStoreId) {
    return <Unavailable message="Select a Store to view its marketing data." />;
  }
  if (!data || loadedStoreId !== selectedStoreId) {
    return <Unavailable message="Store-scoped spend analytics are unavailable until spend has authoritative Store attribution." />;
  }

  return (
    <div className="space-y-6">
      <MarketingKPIs kpis={data.kpis} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Ad Spend vs Paid Revenue" description="Compare Store spend against Store-attributed ad revenue.">
          <SpendVsRevenueChart spend={data.trends.spend} revenue={data.trends.revenue} />
        </ChartCard>
        <ChartCard title="ROAS Trend" description="Track Store-attributed return on ad spend over time.">
          <RoasTrendChart data={data.trends.roas} />
        </ChartCard>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <ChartCard title="Platform Performance" description="Compare advertising channels for this Store.">
            <PlatformComparisonChart data={data.platforms} />
          </ChartCard>
        </div>
        <div className="lg:col-span-2">
          <ChartCard title="Top Campaigns" description="Store-attributed campaign performance by ROAS.">
            <CampaignPerformanceTable campaigns={data.campaigns} />
          </ChartCard>
        </div>
      </div>
    </div>
  );
}

function ChartCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm h-full">
      <div className="flex flex-col space-y-1.5 p-6">
        <h3 className="font-semibold leading-none tracking-tight">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="p-6 pt-0">{children}</div>
    </div>
  );
}

function Unavailable({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center">
      <BarChart2 className="h-12 w-12 text-muted-foreground mb-4" />
      <h3 className="text-lg font-medium">Marketing Data Unavailable</h3>
      <p className="text-muted-foreground max-w-lg mt-2">{message}</p>
    </div>
  );
}

export default function MarketingPage() {
  return (
    <div className="flex flex-col space-y-6 p-8 pt-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between space-y-4 md:space-y-0">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Marketing</h2>
          <p className="text-muted-foreground">Monitor Store-scoped ad spend, ROAS, and campaign performance.</p>
        </div>
        <div className="flex items-center space-x-2">
          <AnalyticsDateFilter />
          <Link href="/dashboard/marketing/pixels">
            <button className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-input bg-background hover:bg-accent h-10 w-10" title="Pixel Settings">
              <Settings className="h-4 w-4" />
            </button>
          </Link>
        </div>
      </div>
      <Suspense fallback={<div className="h-[400px] flex items-center justify-center border rounded-md bg-slate-50">Loading Marketing Data...</div>}>
        <MarketingDashboardContent />
      </Suspense>
    </div>
  );
}
