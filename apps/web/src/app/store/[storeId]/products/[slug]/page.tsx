import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { storefrontApi } from '@/lib/storefront-api';
import { ProductPurchase } from '@/components/storefront/ProductPurchase';
import { ThemePageRenderer } from '@/components/storefront-theme/ThemePageRenderer';

async function load(storeId: string, slug: string) {
  try { return await storefrontApi.product(storeId, slug); } catch { notFound(); }
}

export async function generateMetadata({ params }: { params: { storeId: string; slug: string } }): Promise<Metadata> {
  const result = await load(params.storeId, params.slug);
  const { product } = result;
  return {
    title: product.seo.title,
    description: product.seo.description || undefined,
    alternates: product.seo.canonicalUrl ? { canonical: product.seo.canonicalUrl } : undefined,
    openGraph: {
      title: product.seo.ogTitle || product.seo.title,
      description: product.seo.ogDescription || product.seo.description || undefined,
      images: product.seo.ogImage || product.images[0]?.url ? [product.seo.ogImage || product.images[0].url] : undefined,
      type: 'website',
    },
  };
}

export default async function ProductPage({ params }: { params: { storeId: string; slug: string } }) {
  const { store, product } = await load(params.storeId, params.slug);
  const firstImage = product.images[0] ?? null;
  const offers = product.variants.map((variant) => ({
    '@type': 'Offer',
    priceCurrency: 'DZD',
    price: variant.price.toFixed(2),
    availability: variant.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    url: `/store/${store.id}/products/${product.slug}`,
  }));
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || undefined,
    image: product.images.map((image) => image.url),
    brand: product.brand ? { '@type': 'Brand', name: product.brand.name } : undefined,
    offers,
  };
  const core = (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }} />
      <div className="grid gap-9 lg:grid-cols-[1.05fr_.95fr] lg:gap-14">
        <div className="space-y-3">
          <div className="relative aspect-[4/5] overflow-hidden bg-stone-100">
            {firstImage ? <Image src={firstImage.url} alt={firstImage.alt} fill unoptimized priority className="object-cover" sizes="(max-width: 1024px) 100vw, 52vw" /> : <div className="grid h-full place-items-center text-stone-400">لا توجد صورة</div>}
          </div>
          {product.images.length > 1 && <div className="grid grid-cols-4 gap-2">{product.images.slice(1, 5).map((image) => <div key={image.url} className="relative aspect-square overflow-hidden bg-stone-100"><Image src={image.url} alt={image.alt} fill unoptimized className="object-cover" /></div>)}</div>}
        </div>
        <div className="lg:pt-8">
          <ProductPurchase storeId={store.id} product={product} image={firstImage} />
          {product.description && <div className="mt-9 border-t border-stone-300 pt-7"><h2 className="font-black">تفاصيل المنتج</h2><p className="mt-3 whitespace-pre-line leading-8 text-stone-600">{product.description}</p></div>}
        </div>
      </div>
    </article>
  );
  return <ThemePageRenderer store={store} page="PRODUCT" core={core} />;
}
