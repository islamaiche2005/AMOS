'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { formatDzd } from '@/lib/storefront-api';
import { useStorefrontCart } from './StorefrontCartProvider';

export function CartPageClient({ storeId }: { storeId: string }) {
  const { ready, items, update, remove } = useStorefrontCart();
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  if (!ready) return <div className="storefront-empty">جارٍ تحميل السلة…</div>;
  if (items.length === 0) {
    return (
      <div className="storefront-empty">
        <h1 className="text-2xl font-black">سلتك فارغة</h1>
        <p>اختر ما يناسبك من المتجر ثم عد لإتمام الطلب.</p>
        <Link href={`/store/${storeId}`} className="storefront-primary-button">تصفح المنتجات</Link>
      </div>
    );
  }
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <section>
        <h1 className="text-3xl font-black text-stone-950">سلة الطلب</h1>
        <div className="mt-6 divide-y divide-stone-200 border-y border-stone-200">
          {items.map((item) => (
            <article key={item.variantId} className="grid grid-cols-[88px_1fr] gap-4 py-5 sm:grid-cols-[112px_1fr_auto]">
              <div className="relative aspect-square overflow-hidden bg-stone-100">
                {item.image && <Image src={item.image.url} alt={item.image.alt} fill unoptimized className="object-cover" />}
              </div>
              <div>
                <Link href={`/store/${storeId}/products/${item.productSlug}`} className="font-bold text-stone-950 hover:text-teal-800">
                  {item.productName}
                </Link>
                <p className="mt-1 text-sm text-stone-500">{item.variantName || 'الخيار الأساسي'}</p>
                <p className="font-data mt-2 font-bold">{formatDzd(item.unitPrice)}</p>
                <div className="mt-3 inline-flex items-center border border-stone-300 bg-white">
                  <button className="p-2" aria-label="إنقاص الكمية" onClick={() => update(item.variantId, item.quantity - 1)}><Minus size={15} /></button>
                  <span className="font-data min-w-9 text-center text-sm">{item.quantity}</span>
                  <button className="p-2" aria-label="زيادة الكمية" onClick={() => update(item.variantId, item.quantity + 1)}><Plus size={15} /></button>
                </div>
              </div>
              <div className="col-start-2 flex items-center justify-between sm:col-auto sm:block sm:text-left">
                <p className="font-data font-black">{formatDzd(item.unitPrice * item.quantity)}</p>
                <button onClick={() => remove(item.variantId)} className="mt-0 p-2 text-stone-500 hover:text-red-700 sm:mt-6" aria-label="حذف المنتج"><Trash2 size={18} /></button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <aside className="storefront-summary-ticket h-fit">
        <h2 className="text-xl font-black">ملخص أولي</h2>
        <div className="mt-5 flex justify-between"><span>المنتجات</span><strong className="font-data">{formatDzd(subtotal)}</strong></div>
        <div className="mt-3 flex justify-between text-stone-600"><span>التوصيل</span><span>يُحسب من الخادم</span></div>
        <p className="mt-5 text-xs leading-5 text-stone-500">الأسعار المعروضة إرشادية. يتحقق الخادم من المنتج والمخزون والسعر والتوصيل عند تأكيد الطلب.</p>
        <Link href={`/store/${storeId}/checkout`} className="storefront-primary-button mt-6 w-full">متابعة الطلب</Link>
      </aside>
    </div>
  );
}
