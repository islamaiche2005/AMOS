import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/storefront/CheckoutForm';
import { storefrontApi } from '@/lib/storefront-api';
import { ThemePageRenderer } from '@/components/storefront-theme/ThemePageRenderer';

export const metadata: Metadata = { title: 'إتمام الطلب', robots: { index: false, follow: false } };
export default async function CheckoutPage({ params }: { params: { storeId: string } }) {
  const [store, wilayas] = await Promise.all([
    storefrontApi.store(params.storeId),
    storefrontApi.wilayas(params.storeId),
  ]);
  return <ThemePageRenderer store={store} page="CHECKOUT" core={<CheckoutForm storeId={params.storeId} wilayas={wilayas} />} />;
}
