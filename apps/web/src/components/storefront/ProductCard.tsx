import Image from 'next/image';
import Link from 'next/link';
import { StorefrontProductCard } from '@/types/storefront';
import { formatDzd } from '@/lib/storefront-api';

export function ProductCard({ storeId, product }: { storeId: string; product: StorefrontProductCard }) {
  return (
    <article className="storefront-product-card group">
      <Link href={`/store/${storeId}/products/${product.slug}`} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
        <div className="relative aspect-[4/5] overflow-hidden bg-stone-100">
          {product.image ? (
            <Image
              src={product.image.url}
              alt={product.image.alt}
              fill
              unoptimized
              className="object-cover transition duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            />
          ) : (
            <div className="grid h-full place-items-center text-sm text-stone-400">لا توجد صورة</div>
          )}
          {!product.available && <span className="storefront-stock-label">نفد المخزون</span>}
        </div>
        <div className="space-y-2 p-4">
          {product.category && <p className="text-xs font-semibold text-teal-800">{product.category.name}</p>}
          <h2 className="line-clamp-2 min-h-12 text-base font-bold leading-6 text-stone-900">{product.name}</h2>
          <p className="font-data text-base font-black text-stone-950">
            {product.priceFrom == null ? 'السعر غير متاح' : `ابتداءً من ${formatDzd(product.priceFrom)}`}
          </p>
        </div>
      </Link>
    </article>
  );
}
