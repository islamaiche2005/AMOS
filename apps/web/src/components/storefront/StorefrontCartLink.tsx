'use client';

import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { useStorefrontCart } from './StorefrontCartProvider';

export function StorefrontCartLink({ storeId }: { storeId: string }) {
  const { count } = useStorefrontCart();
  return (
    <Link href={`/store/${storeId}/cart`} className="storefront-icon-button" aria-label={`السلة، ${count} عناصر`}>
      <ShoppingBag size={20} aria-hidden="true" />
      {count > 0 && <span>{count > 99 ? '99+' : count}</span>}
    </Link>
  );
}
