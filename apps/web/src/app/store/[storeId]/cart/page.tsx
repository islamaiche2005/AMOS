import type { Metadata } from 'next';
import { CartPageClient } from '@/components/storefront/CartPageClient';
import { ThemePageRenderer } from '@/components/storefront-theme/ThemePageRenderer';
import { storefrontApi } from '@/lib/storefront-api';

export const metadata: Metadata = { title: 'سلة الطلب', robots: { index: false, follow: false } };
export default async function CartPage({ params }: { params: { storeId: string } }) {
  const store = await storefrontApi.store(params.storeId);
  return <ThemePageRenderer store={store} page="CART" core={<CartPageClient storeId={params.storeId} />} />;
}
