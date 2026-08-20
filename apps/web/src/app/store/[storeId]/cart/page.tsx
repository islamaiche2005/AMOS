import type { Metadata } from 'next';
import { CartPageClient } from '@/components/storefront/CartPageClient';

export const metadata: Metadata = { title: 'سلة الطلب', robots: { index: false, follow: false } };
export default function CartPage({ params }: { params: { storeId: string } }) {
  return <CartPageClient storeId={params.storeId} />;
}
