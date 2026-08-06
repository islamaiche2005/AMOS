import { StatCard } from '@/components/ui/StatCard';

interface ShippingData {
  pending: number;
  delivered: number;
  returned: number;
}

export function DashboardShippingCards({ shipping }: { shipping: ShippingData }) {
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50">الشحن</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard title="شحنات معلقة" value={shipping.pending} icon={<span className="text-xl">📬</span>} />
        <StatCard title="تم التوصيل" value={shipping.delivered} icon={<span className="text-xl">✅</span>} />
        <StatCard title="مرتجعة" value={shipping.returned} icon={<span className="text-xl">↩️</span>} />
      </div>
    </div>
  );
}
