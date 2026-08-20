'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, ShoppingBag } from 'lucide-react';
import { StorefrontImage, StorefrontProduct, StorefrontVariant } from '@/types/storefront';
import { formatDzd } from '@/lib/storefront-api';
import { useStorefrontCart } from './StorefrontCartProvider';

export function ProductPurchase({
  storeId,
  product,
  image,
}: {
  storeId: string;
  product: StorefrontProduct;
  image: StorefrontImage | null;
}) {
  const firstAvailable = product.variants.find((variant) => variant.available);
  const [selectedId, setSelectedId] = useState(firstAvailable?.id ?? product.variants[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const { add } = useStorefrontCart();
  const selected = useMemo(
    () => product.variants.find((variant) => variant.id === selectedId),
    [product.variants, selectedId],
  );

  const addSelected = (variant: StorefrontVariant) => {
    if (!variant.available) return;
    add({
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      variantId: variant.id,
      variantName: variant.name,
      unitPrice: variant.price,
      currency: 'DZD',
      image,
    }, quantity);
    setAdded(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-teal-800">الدفع عند الاستلام</p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-stone-950 sm:text-4xl">{product.name}</h1>
        {selected && <p className="font-data mt-4 text-2xl font-black text-stone-950">{formatDzd(selected.price)}</p>}
      </div>

      {product.variants.length > 0 ? (
        <fieldset>
          <legend className="mb-3 text-sm font-bold text-stone-800">اختر النوع</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {product.variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={() => setSelectedId(variant.id)}
                disabled={!variant.available}
                className={`storefront-variant ${selectedId === variant.id ? 'is-selected' : ''}`}
                aria-pressed={selectedId === variant.id}
              >
                <span>{variant.name || variant.attributes.map((item) => item.value).join(' · ') || 'الخيار الأساسي'}</span>
                <span className="font-data text-xs">{variant.available ? formatDzd(variant.price) : 'غير متاح'}</span>
              </button>
            ))}
          </div>
        </fieldset>
      ) : <p className="storefront-notice">لا توجد أنواع متاحة لهذا المنتج.</p>}

      <div className="flex items-end gap-3">
        <label className="w-28 text-sm font-bold text-stone-800">
          الكمية
          <input
            type="number"
            min={1}
            max={100}
            value={quantity}
            onChange={(event) => setQuantity(Math.max(1, Math.min(100, Number(event.target.value) || 1)))}
            className="storefront-input mt-2"
          />
        </label>
        <button
          type="button"
          disabled={!selected?.available}
          onClick={() => selected && addSelected(selected)}
          className="storefront-primary-button flex-1"
        >
          {added ? <Check size={19} /> : <ShoppingBag size={19} />}
          {added ? 'أضيف إلى السلة' : 'أضف إلى السلة'}
        </button>
      </div>
      {added && (
        <Link href={`/store/${storeId}/cart`} className="inline-flex font-bold text-teal-800 underline underline-offset-4">
          انتقل إلى السلة
        </Link>
      )}
      <div className="storefront-delivery-strip">
        <span>58 ولاية</span><span>الدفع عند الاستلام</span><span>المنزل أو نقطة التوقف</span>
      </div>
    </div>
  );
}
