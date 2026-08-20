import type { Metadata } from 'next';
import { OrderSuccess } from '@/components/storefront/OrderSuccess';

export const metadata: Metadata = { title: 'تم استلام الطلب', robots: { index: false, follow: false } };
export default function SuccessPage({ params }: { params: { storeId: string } }) {
  return <OrderSuccess storeId={params.storeId} />;
}
