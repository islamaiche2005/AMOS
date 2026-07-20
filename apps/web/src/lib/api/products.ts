const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

// Shared interfaces that map to the API results
export interface ProductVariant {
  id: string;
  sku: string;
  status: string;
  attributes: { key: string; value: string }[];
  priceOverride?: {
    basePrice: number;
    currency: string;
    compareAtPrice?: number;
    costPrice?: number;
    isTaxable: boolean;
  };
  stockReference?: string;
}

export interface ProductMedia {
  id: string;
  url: string;
  type: string;
  altText?: string;
  displayOrder: number;
  isPrimary: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string;
  status: string;
  type: string;
  visibility: string;
  pricing: {
    basePrice: number;
    currency: string;
    compareAtPrice?: number;
    costPrice?: number;
    isTaxable: boolean;
  };
  variants: ProductVariant[];
  media: ProductMedia[];
}

export async function getProducts(): Promise<{ data: Product[]; total: number }> {
  // TODO: Implement pagination, filters, sorting in query params
  const res = await fetch(`${API_BASE_URL}/products`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Failed to fetch products');
  }
  return res.json();
}

export async function getProduct(id: string): Promise<Product | null> {
  const res = await fetch(`${API_BASE_URL}/products/${id}`, { cache: 'no-store' });
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`Failed to fetch product ${id}`);
  }
  return res.json();
}

export async function createProduct(data: any): Promise<Product> {
  const res = await fetch(`${API_BASE_URL}/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    throw new Error('Failed to create product');
  }
  return res.json();
}

export async function publishProduct(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/products/${id}/publish`, {
    method: 'PATCH',
  });
  if (!res.ok) throw new Error('Failed to publish product');
}

export async function unpublishProduct(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/products/${id}/unpublish`, {
    method: 'PATCH',
  });
  if (!res.ok) throw new Error('Failed to unpublish product');
}

export async function archiveProduct(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/products/${id}/archive`, {
    method: 'PATCH',
  });
  if (!res.ok) throw new Error('Failed to archive product');
}

export async function restoreProduct(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/products/${id}/restore`, {
    method: 'PATCH',
  });
  if (!res.ok) throw new Error('Failed to restore product');
}
