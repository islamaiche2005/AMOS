import { StatCard } from '@/components/ui/StatCard';

interface ProductData {
  total: number;
  lowStock: number;
  bestSelling: { name: string; totalSold: number }[];
}

export function DashboardProductCards({ products }: { products: ProductData }) {
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50">المنتجات</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard title="إجمالي المنتجات" value={products.total} icon={<span className="text-xl">📦</span>} />
        <StatCard
          title="مخزون منخفض"
          value={products.lowStock}
          icon={<span className="text-xl">⚠️</span>}
          className={products.lowStock > 0 ? 'border-yellow-200 dark:border-yellow-900/50' : ''}
        />
      </div>
      {products.bestSelling.length > 0 && (
        <div className="overflow-hidden rounded-xl bg-white dark:bg-surface-900 shadow-sm border border-surface-100 dark:border-surface-800 p-5">
          <h4 className="text-sm font-medium text-surface-500 dark:text-surface-400 mb-3">
            الأكثر مبيعًا (أفضل 5)
          </h4>
          <div className="space-y-2">
            {products.bestSelling.map((p, i) => (
              <div key={p.name} className="flex items-center justify-between text-sm">
                <span className="text-surface-700 dark:text-surface-300">
                  <span className="text-surface-400 dark:text-surface-500 ml-2">{i + 1}.</span>
                  {p.name}
                </span>
                <span className="font-medium text-surface-900 dark:text-white">{p.totalSold}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
