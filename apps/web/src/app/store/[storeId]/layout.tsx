import { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { storefrontApi } from '@/lib/storefront-api';
import { StorefrontCartProvider } from '@/components/storefront/StorefrontCartProvider';

export async function generateMetadata({ params }: { params: { storeId: string } }): Promise<Metadata> {
  try {
    const store = await storefrontApi.store(params.storeId);
    return {
      title: store.name,
      description: store.description || `تسوق من ${store.name} مع الدفع عند الاستلام والتوصيل داخل الجزائر.`,
      robots: { index: true, follow: true },
    };
  } catch {
    return { title: 'المتجر غير متاح', robots: { index: false, follow: false } };
  }
}

export default async function StorefrontLayout({ children, params }: { children: React.ReactNode; params: { storeId: string } }) {
  let store;
  try {
    store = await storefrontApi.store(params.storeId);
  } catch {
    notFound();
  }
  const style = {
    '--store-primary': store.theme.tokens.brand.primary,
    '--store-accent': store.theme.tokens.brand.accent,
    '--store-surface': store.theme.tokens.brand.surface,
    '--store-text': store.theme.tokens.brand.text,
  } as CSSProperties;
  return (
    <StorefrontCartProvider storeId={store.id}>
      <div
        className="storefront-surface min-h-screen"
        style={style}
        dir={store.theme.direction.toLowerCase()}
        lang={store.theme.locale}
        data-font={store.theme.tokens.font}
        data-size={store.theme.tokens.baseSize}
        data-radius={store.theme.tokens.radius}
        data-width={store.theme.tokens.contentWidth}
        data-spacing={store.theme.tokens.sectionSpacing}
      >
        {children}
      </div>
    </StorefrontCartProvider>
  );
}
