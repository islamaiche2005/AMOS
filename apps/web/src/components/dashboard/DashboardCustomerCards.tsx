import { StatCard } from '@/components/ui/StatCard';

interface CustomerData {
  total: number;
  newToday: number;
  returning: number;
}

export function DashboardCustomerCards({ customers }: { customers: CustomerData }) {
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50">العملاء</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard title="إجمالي العملاء" value={customers.total} icon={<span className="text-xl">👥</span>} />
        <StatCard title="عملاء جدد اليوم" value={customers.newToday} icon={<span className="text-xl">🆕</span>} />
        <StatCard title="عملاء عائدون" value={customers.returning} icon={<span className="text-xl">🔄</span>} />
      </div>
    </div>
  );
}
