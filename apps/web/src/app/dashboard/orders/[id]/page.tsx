import React, { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { getOrdersApi } from '../../../../lib/api/orders';
import { getServerApiClient } from '../../../../lib/server-auth';
import { OrderDetailsPanel } from '../../../../components/orders/OrderDetailsPanel';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../components/ui/LoadingState';

export const metadata = {
  title: 'تفاصيل الطلب | AMOS',
};

export default function OrderDetailsPage({ params }: { params: { id: string } }) {
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/orders"
          className="inline-flex items-center gap-2 text-sm text-surface-500 hover:text-surface-900 dark:hover:text-white mb-4"
        >
          <ArrowRight className="h-4 w-4" />
          العودة إلى الطلبات
        </Link>
      </div>

      <Suspense fallback={<LoadingState />}>
        <OrderDetailsLoader id={params.id} />
      </Suspense>
    </div>
  );
}

async function OrderDetailsLoader({ id }: { id: string }) {
  try {
    const client = await getServerApiClient();
    const res = await getOrdersApi(client).getOrderById(id);
    const order = res;

    if (!order) {
      notFound();
    }

    return <OrderDetailsPanel order={order} />;
  } catch (error: any) {
    if (error?.response?.status === 404) {
      notFound();
    }
    console.error('Failed to fetch order:', error);
    return <ErrorState />;
  }
}
