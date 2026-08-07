import { Suspense } from 'react';
import { marketingServerApi } from '@/lib/api/marketing-server';
import { MarketingKPIs } from '@/components/marketing/MarketingKPIs';
import { RoasTrendChart, SpendVsRevenueChart, PlatformComparisonChart } from '@/components/marketing/MarketingCharts';
import { CampaignPerformanceTable } from '@/components/marketing/CampaignPerformanceTable';
import { AnalyticsDateFilter } from '@/components/analytics/AnalyticsDateFilter';
import { Settings, BarChart2 } from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'Marketing Dashboard - AMOS',
};

async function MarketingDashboardContent({ searchParams }: { searchParams: { range?: string; startDate?: string; endDate?: string } }) {
  const range = searchParams.range || '30d';
  const data = await marketingServerApi.getAnalytics(range, searchParams.startDate, searchParams.endDate);

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <BarChart2 className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium">Marketing Data Unavailable</h3>
        <p className="text-muted-foreground max-w-sm mt-2">
          Make sure your pixel tracking is enabled and orders are being properly attributed.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <MarketingKPIs kpis={data.kpis} />
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
          <div className="flex flex-col space-y-1.5 p-6">
            <h3 className="font-semibold leading-none tracking-tight">Ad Spend vs Paid Revenue</h3>
            <p className="text-sm text-muted-foreground">Compare how much you spend against how much you earn from ads.</p>
          </div>
          <div className="p-6 pt-0">
            <SpendVsRevenueChart spend={data.trends.spend} revenue={data.trends.revenue} />
          </div>
        </div>
        
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
          <div className="flex flex-col space-y-1.5 p-6">
            <h3 className="font-semibold leading-none tracking-tight">ROAS Trend</h3>
            <p className="text-sm text-muted-foreground">Track your Return on Ad Spend over time.</p>
          </div>
          <div className="p-6 pt-0">
            <RoasTrendChart data={data.trends.roas} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="rounded-xl border bg-card text-card-foreground shadow-sm h-full">
            <div className="flex flex-col space-y-1.5 p-6">
              <h3 className="font-semibold leading-none tracking-tight">Platform Performance</h3>
              <p className="text-sm text-muted-foreground">Compare metrics across advertising channels.</p>
            </div>
            <div className="p-6 pt-0">
              <PlatformComparisonChart data={data.platforms} />
            </div>
          </div>
        </div>
        
        <div className="lg:col-span-2">
          <div className="rounded-xl border bg-card text-card-foreground shadow-sm h-full">
            <div className="flex flex-col space-y-1.5 p-6">
              <h3 className="font-semibold leading-none tracking-tight">Top Campaigns</h3>
              <p className="text-sm text-muted-foreground">Best performing marketing campaigns by ROAS.</p>
            </div>
            <div className="p-6 pt-0">
              <CampaignPerformanceTable campaigns={data.campaigns} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MarketingPage({ searchParams }: { searchParams: { range?: string; startDate?: string; endDate?: string } }) {
  return (
    <div className="flex flex-col space-y-6 p-8 pt-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between space-y-4 md:space-y-0">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Marketing</h2>
          <p className="text-muted-foreground">Monitor your ad spend, ROAS, and campaign performance.</p>
        </div>
        
        <div className="flex items-center space-x-2">
          <AnalyticsDateFilter />
          
          <Link href="/dashboard/marketing/pixels">
            <button className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 w-10" title="Pixel Settings">
              <Settings className="h-4 w-4" />
            </button>
          </Link>
        </div>
      </div>

      <Suspense fallback={<div className="h-[400px] flex items-center justify-center border rounded-md bg-slate-50">Loading Marketing Data...</div>}>
        <MarketingDashboardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
