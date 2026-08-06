import { StatCard } from '@/components/ui/StatCard';

interface FinanceData {
  revenue: number;
  expenses: number;
  netProfit: number;
  aov: number;
}

export function DashboardFinanceCards({ finance }: { finance: FinanceData }) {
  const fmt = (n: number) => n.toLocaleString('fr-DZ');

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50">المالية</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard title="الإيرادات" value={`${fmt(finance.revenue)} د.ج`} icon={<span className="text-xl">💰</span>} />
        <StatCard title="المصاريف" value={`${fmt(finance.expenses)} د.ج`} icon={<span className="text-xl">📉</span>} />
        <StatCard
          title="صافي الربح"
          value={`${fmt(finance.netProfit)} د.ج`}
          icon={<span className="text-xl">{finance.netProfit >= 0 ? '📈' : '📉'}</span>}
          className={finance.netProfit < 0 ? 'border-red-200 dark:border-red-900/50' : ''}
        />
        <StatCard title="متوسط قيمة الطلب" value={`${fmt(finance.aov)} د.ج`} icon={<span className="text-xl">🧮</span>} />
      </div>
    </div>
  );
}
