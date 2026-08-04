import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { ProductsTable } from '@/components/products/ProductsTable';
import { fetchServerData, PaginatedData } from '@/lib/server-api';
import { parseTableParams } from '@/lib/utils/search-params';
import { Product } from '@/lib/api/products';
import { ErrorState } from '@/components/ui/ErrorState';
import { Package, TrendingUp, AlertCircle, Plus } from 'lucide-react';
import Link from 'next/link';

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const params = parseTableParams(searchParams, 'createdAt');
  
  let data: PaginatedData<Product> | null = null;
  let errorMsg = '';

  try {
    data = await fetchServerData<PaginatedData<Product>>('/products', {
      page: params.page,
      limit: params.limit,
      sort: params.sort,
      dir: params.dir,
      q: params.search || undefined,
    });
  } catch (error: any) {
    errorMsg = error.message || 'حدث خطأ أثناء جلب المنتجات';
  }

  // Action button for the header
  const actions = (
    <Link href="/dashboard/products/new" className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-brand-600 rounded-lg hover:bg-brand-700 transition-colors">
      <Plus className="w-4 h-4 ml-2" />
      إضافة منتج
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader 
        title="المنتجات" 
        description="إدارة الكتالوج والمنتجات الخاصة بك"
        actions={actions}
      />

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="إجمالي المنتجات"
          value={data?.meta?.total || 0}
          icon={<Package className="w-5 h-5" />}
        />
        <StatCard
          title="منتجات نشطة"
          value="--" // In real app, from backend stats
          icon={<TrendingUp className="w-5 h-5" />}
        />
        <StatCard
          title="تنبيهات المخزون"
          value="--"
          icon={<AlertCircle className="w-5 h-5" />}
          trend={{ value: 0, label: "منخفضة المخزون", isPositive: false }}
        />
      </div>

      {/* Table / State */}
      {errorMsg ? (
        <ErrorState title="فشل في تحميل المنتجات" message={errorMsg} />
      ) : data ? (
        <ProductsTable data={data} />
      ) : null}
    </div>
  );
}
