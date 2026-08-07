'use client';

import { CampaignData } from '@/lib/api/marketing';

export function CampaignPerformanceTable({ campaigns }: { campaigns: CampaignData[] }) {
  const formatCurrency = (val: number) => new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD' }).format(val);

  if (!campaigns || campaigns.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No campaign data available for this period.</div>;
  }

  // Sort campaigns by ROAS descending
  const sortedCampaigns = [...campaigns].sort((a, b) => b.roas - a.roas);

  return (
    <div className="rounded-md border overflow-hidden">
      <table className="w-full text-sm text-left">
        <thead className="bg-slate-50 text-slate-700">
          <tr>
            <th className="px-4 py-3 font-medium">Campaign Name</th>
            <th className="px-4 py-3 font-medium">Platform</th>
            <th className="px-4 py-3 font-medium text-right">Spend</th>
            <th className="px-4 py-3 font-medium text-right">Revenue</th>
            <th className="px-4 py-3 font-medium text-right">Orders</th>
            <th className="px-4 py-3 font-medium text-right">ROAS</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {sortedCampaigns.map((campaign) => (
            <tr key={campaign.id} className="hover:bg-slate-50/50">
              <td className="px-4 py-3 font-medium">{campaign.name}</td>
              <td className="px-4 py-3 capitalize">{campaign.platform}</td>
              <td className="px-4 py-3 text-right">{formatCurrency(campaign.spend)}</td>
              <td className="px-4 py-3 text-right text-blue-600 font-medium">{formatCurrency(campaign.revenue)}</td>
              <td className="px-4 py-3 text-right">{campaign.orders}</td>
              <td className={`px-4 py-3 text-right font-bold ${campaign.roas >= 2 ? 'text-emerald-600' : campaign.roas >= 1 ? 'text-amber-600' : 'text-red-600'}`}>
                {campaign.roas.toFixed(2)}x
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
