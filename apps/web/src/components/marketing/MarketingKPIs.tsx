'use client';

import { MarketingKPIs as MarketingKPIsData } from '@/lib/api/marketing';
import { TrendingUp, DollarSign, Target, UserPlus, MousePointerClick, Percent } from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';

export function MarketingKPIs({ kpis }: { kpis: MarketingKPIsData }) {
  const formatCurrency = (val: number) => new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD' }).format(val);
  
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <StatCard
        title="Total Ad Spend"
        value={formatCurrency(kpis.totalSpend)}
        icon={<DollarSign className="h-4 w-4 text-red-500" />}
      />

      <StatCard
        title="ROAS"
        value={`${kpis.roas.toFixed(2)}x`}
        icon={<TrendingUp className="h-4 w-4 text-emerald-500" />}
      />

      <StatCard
        title="Paid Revenue"
        value={formatCurrency(kpis.paidRevenue)}
        icon={<DollarSign className="h-4 w-4 text-blue-500" />}
      />

      <StatCard
        title="Organic Revenue"
        value={formatCurrency(kpis.organicRevenue)}
        icon={<DollarSign className="h-4 w-4 text-muted-foreground" />}
      />

      <StatCard
        title="CPA (Cost per Acquisition)"
        value={formatCurrency(kpis.cpa)}
        icon={<Target className="h-4 w-4 text-orange-500" />}
      />

      <StatCard
        title="CAC (Customer Acquisition)"
        value={formatCurrency(kpis.cac)}
        icon={<UserPlus className="h-4 w-4 text-purple-500" />}
      />

      <StatCard
        title="Conversion Rate"
        value={`${kpis.conversionRate.toFixed(2)}%`}
        icon={<Percent className="h-4 w-4 text-muted-foreground" />}
      />

      <StatCard
        title="Cost per Click (CPC)"
        value={formatCurrency(kpis.cpc)}
        icon={<MousePointerClick className="h-4 w-4 text-muted-foreground" />}
      />
    </div>
  );
}
