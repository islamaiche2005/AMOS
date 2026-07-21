export default function DashboardPage() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold text-surface-900 dark:text-surface-50">
          مرحبًا بك في AMOS
        </h2>
        <p className="mt-1 text-surface-500">
          نظرة عامة على عمليات التجارة الإلكترونية الخاصة بك
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'إجمالي الطلبات', value: '—', icon: '🛒', color: 'brand' },
          { label: 'قيد التأكيد', value: '—', icon: '⏳', color: 'yellow' },
          { label: 'قيد التوصيل', value: '—', icon: '🚚', color: 'blue' },
          { label: 'الإيرادات', value: '—', icon: '💰', color: 'green' },
        ].map((stat) => (
          <div key={stat.label} className="amos-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-surface-500">{stat.label}</p>
                <p className="mt-1 text-2xl font-bold text-surface-900 dark:text-surface-50">
                  {stat.value}
                </p>
              </div>
              <span className="text-3xl">{stat.icon}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="amos-card">
          <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50">
            آخر الطلبات
          </h3>
          <p className="mt-4 text-center text-surface-400 py-12">
            سيتم عرض الطلبات الأخيرة هنا في المرحلة التالية
          </p>
        </div>
        <div className="amos-card">
          <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50">
            نشاط التوصيل
          </h3>
          <p className="mt-4 text-center text-surface-400 py-12">
            سيتم عرض نشاط التوصيل هنا في المرحلة التالية
          </p>
        </div>
      </div>
    </div>
  );
}
