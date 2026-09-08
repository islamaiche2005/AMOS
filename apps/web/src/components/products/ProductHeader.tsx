import Link from 'next/link';
import { Product } from '@/lib/api/products';
import { ProductStatusBadge } from './ProductStatusBadge';

export function ProductHeader({ product }: { product: Product }) {
  return (
    <div className="amos-panel mb-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="amos-heading text-xl font-black">{product.name}</h1>
          <ProductStatusBadge status={product.status} />
        </div>
        <p className="amos-muted mt-2 font-mono text-[10px]">{product.store.name} · {product.id}</p>
      </div>
      <Link className="amos-button-secondary" href={`/dashboard/products/${product.id}`}>إدارة المنتج</Link>
    </div>
  );
}
