import { storefrontApi } from '@/lib/storefront-api';
import { ThemePageRenderer } from '@/components/storefront-theme/ThemePageRenderer';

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
  return <ThemePageRenderer store={catalog.store} page="HOME" catalog={catalog} searchParams={searchParams} />;
}
