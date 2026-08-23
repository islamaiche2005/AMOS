import { Fragment, ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MapPin, PackageCheck, PhoneCall } from 'lucide-react';
import { ProductCard } from '@/components/storefront/ProductCard';
import { StorefrontCartLink } from '@/components/storefront/StorefrontCartLink';
import {
  StorefrontCatalog,
  StorefrontPageType,
  StorefrontStore,
  StorefrontThemeBlock,
  StorefrontThemeSection,
} from '@/types/storefront';

interface ThemePageRendererProps {
  store: StorefrontStore;
  page: StorefrontPageType;
  core?: ReactNode;
  catalog?: StorefrontCatalog;
  searchParams?: { page?: string; q?: string; category?: string; collection?: string };
}

const stringSetting = (section: StorefrontThemeSection, key: string) =>
  typeof section.settings[key] === 'string' ? section.settings[key] as string : '';
const booleanSetting = (section: StorefrontThemeSection, key: string) => section.settings[key] === true;
const numberSetting = (section: StorefrontThemeSection, key: string, fallback: number) =>
  typeof section.settings[key] === 'number' ? section.settings[key] as number : fallback;

function ActionLink({ block }: { block: StorefrontThemeBlock }) {
  return (
    <Link
      href={block.settings.href}
      className={block.settings.variant === 'SECONDARY' ? 'storefront-secondary-button' : 'storefront-primary-button'}
    >
      {block.settings.label}
    </Link>
  );
}

function HeaderSection({ section, store }: { section: StorefrontThemeSection; store: StorefrontStore }) {
  const announcement = stringSetting(section, 'announcement');
  return (
    <>
      {announcement && <div className="storefront-announcement">{announcement}</div>}
      <header className="storefront-header">
        <div className="storefront-shell flex h-20 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href={`/store/${store.id}`} className="flex min-w-0 items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--store-primary)]">
            {booleanSetting(section, 'showLogo') && (store.logoUrl
              ? <Image src={store.logoUrl} alt="" width={44} height={44} unoptimized className="h-11 w-11 object-contain" />
              : <span className="storefront-logo-fallback">{store.name.slice(0, 1)}</span>)}
            {booleanSetting(section, 'showStoreName') && <span className="truncate text-xl font-black">{store.name}</span>}
          </Link>
          <nav className="flex items-center gap-2" aria-label="التنقل الرئيسي">
            {section.blocks.filter((block) => !block.settings.href.endsWith('/cart')).map((block) => (
              <Link key={block.id} href={block.settings.href} className="hidden px-3 py-2 text-sm font-bold opacity-75 hover:opacity-100 sm:block">
                {block.settings.label}
              </Link>
            ))}
            <StorefrontCartLink storeId={store.id} />
          </nav>
        </div>
      </header>
    </>
  );
}

function HeroSection({ section }: { section: StorefrontThemeSection }) {
  const imageUrl = stringSetting(section, 'imageUrl');
  const centered = stringSetting(section, 'alignment') === 'CENTER';
  return (
    <section id={section.id} className={`storefront-section storefront-hero-section ${centered ? 'text-center' : ''}`}>
      <div className={`storefront-shell grid items-center gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_.75fr] lg:px-8 ${centered ? 'justify-items-center lg:grid-cols-1' : ''}`}>
        <div className={centered ? 'max-w-3xl' : ''}>
          {stringSetting(section, 'eyebrow') && <p className="storefront-eyebrow">{stringSetting(section, 'eyebrow')}</p>}
          <h1 className="mt-3 text-4xl font-black leading-tight sm:text-6xl">{stringSetting(section, 'heading')}</h1>
          {stringSetting(section, 'text') && <p className="mt-5 max-w-2xl text-base leading-8 opacity-70 sm:text-lg">{stringSetting(section, 'text')}</p>}
          {section.blocks.length > 0 && <div className={`mt-7 flex flex-wrap gap-3 ${centered ? 'justify-center' : ''}`}>{section.blocks.map((block) => <ActionLink key={block.id} block={block} />)}</div>}
        </div>
        {!centered && (imageUrl
          ? <div className="relative aspect-[4/3] min-h-64 overflow-hidden bg-white/50"><Image src={imageUrl} alt="" fill unoptimized className="object-cover" sizes="(max-width: 1024px) 100vw, 42vw" /></div>
          : <div className="storefront-hero-mark" aria-hidden="true"><span>58</span><small>ولاية</small></div>)}
      </div>
    </section>
  );
}

function ProductGridSection({ section, store, catalog, searchParams = {} }: {
  section: StorefrontThemeSection;
  store: StorefrontStore;
  catalog?: StorefrontCatalog;
  searchParams?: ThemePageRendererProps['searchParams'];
}) {
  if (!catalog) return null;
  const limit = numberSetting(section, 'limit', 12);
  const query = new URLSearchParams();
  if (searchParams.q) query.set('q', searchParams.q);
  if (searchParams.category) query.set('category', searchParams.category);
  if (searchParams.collection) query.set('collection', searchParams.collection);
  const pageLink = (page: number) => {
    const next = new URLSearchParams(query);
    next.set('page', String(page));
    return `/store/${store.id}?${next.toString()}`;
  };
  return (
    <section id={section.id} className="storefront-section">
      <div className="storefront-shell px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {stringSetting(section, 'eyebrow') && <p className="storefront-eyebrow">{stringSetting(section, 'eyebrow')}</p>}
            <h2 className="mt-1 text-2xl font-black">{stringSetting(section, 'title')}</h2>
          </div>
          {booleanSetting(section, 'showSearch') && <form className="flex w-full max-w-md gap-2" action={`/store/${store.id}`}>
            <label className="sr-only" htmlFor={`${section.id}-search`}>ابحث عن منتج</label>
            <input id={`${section.id}-search`} name="q" defaultValue={searchParams.q} className="storefront-input !mt-0" placeholder="ابحث عن منتج…" maxLength={100} />
            <button className="storefront-secondary-button" type="submit">بحث</button>
          </form>}
        </div>
        {booleanSetting(section, 'showCategories') && catalog.filters.categories.length > 0 && <nav className="mt-5 flex flex-wrap gap-2" aria-label="فئات المنتجات">
          <Link href={`/store/${store.id}`} className={`storefront-chip ${!searchParams.category ? 'is-active' : ''}`}>الكل</Link>
          {catalog.filters.categories.map((category) => <Link key={category.id} href={`/store/${store.id}?category=${encodeURIComponent(category.slug)}`} className={`storefront-chip ${searchParams.category === category.slug ? 'is-active' : ''}`}>{category.name}</Link>)}
        </nav>}
        {catalog.items.length ? <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {catalog.items.slice(0, limit).map((product) => <ProductCard key={product.id} storeId={store.id} product={product} />)}
        </div> : <div className="storefront-empty mt-8"><h2 className="text-xl font-black">لا توجد نتائج</h2><p>جرّب بحثًا آخر أو اعرض كل المنتجات.</p><Link href={`/store/${store.id}`} className="storefront-secondary-button">عرض الكل</Link></div>}
        {catalog.meta.totalPages > 1 && <nav className="mt-10 flex justify-center gap-3" aria-label="صفحات الكتالوج">
          {catalog.meta.page > 1 && <Link href={pageLink(catalog.meta.page - 1)} className="storefront-secondary-button">السابق</Link>}
          <span className="grid place-items-center px-4 text-sm font-bold">{catalog.meta.page} / {catalog.meta.totalPages}</span>
          {catalog.meta.page < catalog.meta.totalPages && <Link href={pageLink(catalog.meta.page + 1)} className="storefront-secondary-button">التالي</Link>}
        </nav>}
      </div>
    </section>
  );
}

function TextSection({ section }: { section: StorefrontThemeSection }) {
  const centered = stringSetting(section, 'alignment') === 'CENTER';
  return <section id={section.id} className="storefront-section"><div className={`storefront-shell px-4 sm:px-6 lg:px-8 ${centered ? 'text-center' : ''}`}>
    <div className={`border-y py-10 ${centered ? 'mx-auto max-w-3xl' : ''}`}>
      {stringSetting(section, 'eyebrow') && <p className="storefront-eyebrow">{stringSetting(section, 'eyebrow')}</p>}
      <h2 className="mt-2 text-2xl font-black sm:text-3xl">{stringSetting(section, 'heading')}</h2>
      <p className="mt-4 whitespace-pre-line leading-8 opacity-70">{stringSetting(section, 'body')}</p>
    </div>
  </div></section>;
}

function BannerSection({ section }: { section: StorefrontThemeSection }) {
  return <section id={section.id} className="storefront-section"><div className="storefront-shell px-4 sm:px-6 lg:px-8">
    <div className={`storefront-banner storefront-banner-${stringSetting(section, 'tone').toLowerCase()}`}>
      <div><h2 className="text-2xl font-black">{stringSetting(section, 'heading')}</h2>{stringSetting(section, 'text') && <p className="mt-3 max-w-2xl leading-7 opacity-75">{stringSetting(section, 'text')}</p>}</div>
      {section.blocks.map((block) => <ActionLink key={block.id} block={block} />)}
    </div>
  </div></section>;
}

function FooterSection({ section, store }: { section: StorefrontThemeSection; store: StorefrontStore }) {
  return <footer id={section.id} className="mt-12 border-t bg-white/70"><div className="storefront-shell grid gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6 lg:px-8">
    <div><p className="font-black">{store.name}</p>{booleanSetting(section, 'showDescription') && <p className="mt-2 text-sm leading-6 opacity-65">{store.description || 'متجر جزائري بتجربة طلب واضحة وآمنة.'}</p>}</div>
    <div className="space-y-2 text-sm opacity-65"><p className="flex items-center gap-2"><MapPin size={16} />توصيل عبر 58 ولاية</p><p className="flex items-center gap-2"><PackageCheck size={16} />المخزون والسعر يتحقق منهما الخادم</p><p className="flex items-center gap-2"><PhoneCall size={16} />تأكيد الطلب قبل الشحن</p></div>
    <div className="text-sm opacity-60"><p>{stringSetting(section, 'legalText')}</p><nav className="mt-3 flex flex-wrap gap-3" aria-label="روابط التذييل">{section.blocks.map((block) => <Link key={block.id} href={block.settings.href} className="font-bold underline-offset-4 hover:underline">{block.settings.label}</Link>)}</nav></div>
  </div></footer>;
}

function renderSection(section: StorefrontThemeSection, props: ThemePageRendererProps) {
  switch (section.type) {
    case 'HEADER': return <HeaderSection section={section} store={props.store} />;
    case 'HERO': return <HeroSection section={section} />;
    case 'PRODUCT_GRID': return <ProductGridSection section={section} store={props.store} catalog={props.catalog} searchParams={props.searchParams} />;
    case 'TEXT': return <TextSection section={section} />;
    case 'BANNER': return <BannerSection section={section} />;
    case 'FOOTER': return <FooterSection section={section} store={props.store} />;
  }
}

export function ThemePageRenderer(props: ThemePageRendererProps) {
  const sections = props.store.theme.templates[props.page].sections.filter((section) => section.enabled);
  let coreRendered = false;
  return <>{sections.map((section) => {
    const beforeFooter = section.type === 'FOOTER' && props.core !== undefined && !coreRendered;
    if (beforeFooter) coreRendered = true;
    return <Fragment key={section.id}>
      {beforeFooter && <main className="storefront-shell px-4 py-8 sm:px-6 sm:py-12 lg:px-8">{props.core}</main>}
      {renderSection(section, props)}
    </Fragment>;
  })}</>;
}
