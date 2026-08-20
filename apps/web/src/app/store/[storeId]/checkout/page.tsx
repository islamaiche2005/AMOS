import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/storefront/CheckoutForm';
import { storefrontApi } from '@/lib/storefront-api';

export const metadata: Metadata = { title: 'إتمام الطلب', robots: { index: false, follow: false } };
export default async function CheckoutPage({ params }: { params: { storeId: string } }) {
  const wilayas = await storefrontApi.wilayas(params.storeId);
  return <CheckoutForm storeId={params.storeId} wilayas={wilayas} />;
}
