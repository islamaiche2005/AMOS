import { StatCard } from '@/components/ui/StatCard';

interface OrdersKPI {
  total: number;
  today: number;
  pending: number;
  confirmed: number;
  processing: number;
  shipped: number;
  delivered: number;
  returned: number;
}

export function DashboardKPICards({ orders }: { orders: OrdersKPI }) {
  const cards = [
    { title: 'إجمالي الطلبات', value: orders.total, icon: '🛒' },
    { title: 'طلبات اليوم', value: orders.today, icon: '📅' },
    { title: 'قيد الانتظار', value: orders.pending, icon: '⏳' },
    { title: 'مؤكدة', value: orders.confirmed, icon: '✅' },
    { title: 'قيد التحضير', value: orders.processing, icon: '📦' },
    { title: 'تم الشحن', value: orders.shipped, icon: '🚚' },
    { title: 'تم التوصيل', value: orders.delivered, icon: '✔️' },
    { title: 'مرتجعة', value: orders.returned, icon: '↩️' },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <StatCard
          key={card.title}
          title={card.title}
          value={card.value}
          icon={<span className="text-xl">{card.icon}</span>}
        />
      ))}
    </div>
  );
}
