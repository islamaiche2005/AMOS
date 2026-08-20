import {
  AlgeriaWilaya,
  StorefrontCatalog,
  StorefrontOrderReceipt,
  StorefrontProduct,
  StorefrontStore,
} from '@/types/storefront';

const serverApiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

function apiBase(): string {
  return typeof window === 'undefined' ? serverApiBase : '/api/v1';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    cache: init?.method && init.method !== 'GET' ? 'no-store' : 'no-store',
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof payload?.message === 'string'
      ? payload.message
      : typeof payload?.error === 'string'
        ? payload.error
        : 'تعذر إتمام الطلب. حاول مرة أخرى.';
    throw new Error(message);
  }
  return (payload?.data ?? payload) as T;
}

const storePath = (storeId: string) => `/public/storefront/${encodeURIComponent(storeId)}`;

export const storefrontApi = {
  store: (storeId: string) => request<StorefrontStore>(storePath(storeId)),
  catalog: (storeId: string, query = '') =>
    request<StorefrontCatalog>(`${storePath(storeId)}/catalog${query ? `?${query}` : ''}`),
  product: async (storeId: string, slug: string) => {
    const result = await request<{ store: StorefrontStore; product: StorefrontProduct }>(
      `${storePath(storeId)}/products/${encodeURIComponent(slug)}`,
    );
    return result;
  },
  wilayas: (storeId: string) => request<AlgeriaWilaya[]>(`${storePath(storeId)}/wilayas`),
  checkout: (storeId: string, idempotencyKey: string, body: Record<string, unknown>) =>
    request<StorefrontOrderReceipt>(`${storePath(storeId)}/checkout`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(body),
    }),
};

export function formatDzd(value: number): string {
  return `${new Intl.NumberFormat('ar-DZ', { maximumFractionDigits: 2 }).format(value)} دج`;
}
