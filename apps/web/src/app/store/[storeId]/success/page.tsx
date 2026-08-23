import type { Metadata } from 'next';
import { OrderSuccess } from '@/components/storefront/OrderSuccess';
import { ThemePageRenderer } from '@/components/storefront-theme/ThemePageRenderer';
import { storefrontApi } from '@/lib/storefront-api';

export const metadata: Metadata = { title: 'تم استلام الطلب', robots: { index: false, follow: false } };
export default async function SuccessPage({ params }: { params: { storeId: string } }) {
  const store = await storefrontApi.store(params.storeId);
  return <ThemePageRenderer store={store} page="SUCCESS" core={<OrderSuccess storeId={params.storeId} />} />;
}
