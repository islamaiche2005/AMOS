import Link from 'next/link';
import { ProductCard } from '@/components/storefront/ProductCard';
import { storefrontApi } from '@/lib/storefront-api';

export default async function StorefrontHome({
  params,
  searchParams,
}: {
  params: { storeId: string };
  searchParams: { page?: string; q?: string; category?: string; collection?: string };
}) {
  const query = new URLSearchParams();
  if (searchParams.page) query.set('page', searchParams.page);
  if (searchParams.q) query.set('q', searchParams.q);
  if (searchParams.category) query.set('category', searchParams.category);
  if (searchParams.collection) query.set('collection', searchParams.collection);
  const catalog = await storefrontApi.catalog(params.storeId, query.toString());
  const baseQuery = new URLSearchParams(query);
  baseQuery.delete('page');
  const pageLink = (page: number) => {
    const value = new URLSearchParams(baseQuery);
    value.set('page', String(page));
    return `/store/${params.storeId}?${value.toString()}`;
  };
  return (
    <>
      <section className="storefront-hero">
        <div>
          <p className="text-sm font-black text-amber-700">متجر جزائري · دفع عند الاستلام</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-black leading-tight text-stone-950 sm:text-6xl">{catalog.store.name}</h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-stone-600 sm:text-lg">{catalog.store.description || 'اختيارات موثوقة، سعر واضح، وتأكيد هاتفي قبل الشحن.'}</p>
        </div>
        <div className="storefront-hero-mark" aria-hidden="true"><span>58</span><small>ولاية</small></div>
      </section>

      <section className="mt-12">
        <div className="flex flex-col gap-4 border-b border-stone-300 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-xs font-bold text-stone-500">الكتالوج</p><h2 className="mt-1 text-2xl font-black">المنتجات المتاحة</h2></div>
          <form className="flex w-full max-w-md gap-2" action={`/store/${params.storeId}`}>
            <label className="sr-only" htmlFor="catalog-search">ابحث عن منتج</label>
            <input id="catalog-search" name="q" defaultValue={searchParams.q} className="storefront-input" placeholder="ابحث عن منتج…" maxLength={100} />
            <button className="storefront-secondary-button" type="submit">بحث</button>
          </form>
        </div>
        {catalog.filters.categories.length > 0 && (
          <nav className="mt-5 flex flex-wrap gap-2" aria-label="فئات المنتجات">
            <Link href={`/store/${params.storeId}`} className={`storefront-chip ${!searchParams.category ? 'is-active' : ''}`}>الكل</Link>
            {catalog.filters.categories.map((category) => <Link key={category.id} href={`/store/${params.storeId}?category=${encodeURIComponent(category.slug)}`} className={`storefront-chip ${searchParams.category === category.slug ? 'is-active' : ''}`}>{category.name}</Link>)}
          </nav>
        )}
        {catalog.items.length ? (
          <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {catalog.items.map((product) => <ProductCard key={product.id} storeId={params.storeId} product={product} />)}
          </div>
        ) : (
          <div className="storefront-empty mt-8"><h2 className="text-xl font-black">لا توجد نتائج</h2><p>جرّب بحثًا آخر أو اعرض كل المنتجات.</p><Link href={`/store/${params.storeId}`} className="storefront-secondary-button">عرض الكل</Link></div>
        )}
        {catalog.meta.totalPages > 1 && <nav className="mt-10 flex justify-center gap-3" aria-label="صفحات الكتالوج">
          {catalog.meta.page > 1 && <Link href={pageLink(catalog.meta.page - 1)} className="storefront-secondary-button">السابق</Link>}
          <span className="grid place-items-center px-4 text-sm font-bold">{catalog.meta.page} / {catalog.meta.totalPages}</span>
          {catalog.meta.page < catalog.meta.totalPages && <Link href={pageLink(catalog.meta.page + 1)} className="storefront-secondary-button">التالي</Link>}
        </nav>}
      </section>
    </>
  );
}
