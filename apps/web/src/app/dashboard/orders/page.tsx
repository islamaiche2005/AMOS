import React, { Suspense } from 'react';
import { getOrdersApi } from '../../../lib/api/orders';
import { getServerApiClient } from '../../../lib/server-auth';
import { OrdersTable } from '../../../components/orders/OrdersTable';
import { Pagination } from '../../../components/orders/Pagination';
import { OrdersSearch } from '../../../components/orders/OrdersSearch';
import { FilterBar } from '../../../components/orders/FilterBar';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { LoadingState } from '../../../components/ui/LoadingState';
import { Plus } from 'lucide-react';

export const metadata = {
  title: 'الطلبات | AMOS',
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const page = typeof searchParams.page === 'string' ? parseInt(searchParams.page, 10) : 1;
  const search = typeof searchParams.search === 'string' ? searchParams.search : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-white">إدارة الطلبات</h1>
          <p className="mt-1 text-sm text-surface-500">
            عرض وتحديث ومتابعة جميع الطلبات الواردة إلى متجرك.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
            <Plus className="h-4 w-4" />
            طلب جديد
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <OrdersSearch />
        <FilterBar />
      </div>

      <Suspense fallback={<LoadingState />}>
        <OrdersListLoader page={page} search={search} />
      </Suspense>
    </div>
  );
}

async function OrdersListLoader({ page, search }: { page: number; search?: string }) {
  try {
    const client = await getServerApiClient();
    const res = await getOrdersApi(client).getOrders({ page, search });
    const orders = res || [];
    
    // In a real scenario, we'd get totalPages from the meta object.
    const totalPages = 1;

    if (orders.length === 0) {
      return (
        <EmptyState 
          title="لا توجد طلبات" 
          description="لم يتم العثور على أي طلبات تطابق معايير البحث." 
        />
      );
    }

    return (
      <div className="space-y-4">
        <OrdersTable orders={orders} />
        <Pagination currentPage={page} totalPages={totalPages} />
      </div>
    );
  } catch (error) {
    console.error('Failed to fetch orders:', error);
    return <ErrorState />;
  }
}
