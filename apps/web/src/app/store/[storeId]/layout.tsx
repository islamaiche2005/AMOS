import { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { MapPin, PackageCheck, PhoneCall } from 'lucide-react';
import { storefrontApi } from '@/lib/storefront-api';
import { StorefrontCartProvider } from '@/components/storefront/StorefrontCartProvider';
import { StorefrontCartLink } from '@/components/storefront/StorefrontCartLink';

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
    '--store-primary': store.branding.primaryColor,
    '--store-accent': store.branding.accentColor,
  } as CSSProperties;
  return (
    <StorefrontCartProvider storeId={store.id}>
      <div className="storefront-surface min-h-screen bg-[#f7f5ef] text-stone-950" style={style}>
        <div className="bg-teal-950 px-4 py-2 text-center text-xs font-semibold text-teal-50">
          الدفع عند الاستلام · التوصيل حسب الولاية · المنزل أو نقطة التوقف
        </div>
        <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-[#f7f5ef]/95 backdrop-blur">
          <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <Link href={`/store/${store.id}`} className="flex min-w-0 items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
              {store.logoUrl ? <Image src={store.logoUrl} alt="" width={44} height={44} unoptimized className="h-11 w-11 object-contain" /> : <span className="grid h-11 w-11 place-items-center bg-teal-900 text-lg font-black text-white">{store.name.slice(0, 1)}</span>}
              <span className="truncate text-xl font-black">{store.name}</span>
            </Link>
            <nav className="flex items-center gap-2" aria-label="التنقل الرئيسي">
              <Link href={`/store/${store.id}`} className="hidden px-3 py-2 text-sm font-bold text-stone-700 hover:text-teal-800 sm:block">المنتجات</Link>
              <StorefrontCartLink storeId={store.id} />
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">{children}</main>
        <footer className="mt-16 border-t border-stone-200 bg-white">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6 lg:px-8">
            <div><p className="font-black">{store.name}</p><p className="mt-2 text-sm leading-6 text-stone-600">{store.description || 'متجر جزائري بتجربة طلب واضحة وآمنة.'}</p></div>
            <div className="space-y-2 text-sm text-stone-600"><p className="flex items-center gap-2"><MapPin size={16} />توصيل عبر 58 ولاية</p><p className="flex items-center gap-2"><PackageCheck size={16} />المخزون والسعر يتحقق منهما الخادم</p><p className="flex items-center gap-2"><PhoneCall size={16} />تأكيد الطلب قبل الشحن</p></div>
            <p className="text-sm leading-6 text-stone-500">AMOS Storefront · الأسعار النهائية والتوصيل تُحسب عند تأكيد الطلب.</p>
          </div>
        </footer>
      </div>
    </StorefrontCartProvider>
  );
}
