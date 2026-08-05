import { apiClient } from '../api-client';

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
  const res = await apiClient.get<{ data: Product[]; total: number }>('/products');
  return res.data;
}

export async function getProduct(id: string): Promise<Product | null> {
  try {
    const res = await apiClient.get<Product>(`/products/${id}`);
    return res.data;
  } catch (error: any) {
    if (error.response?.status === 404) return null;
    throw error;
  }
}

export async function createProduct(data: any): Promise<Product> {
  const payload = {
    name: data.name,
    slug: data.slug,
    description: data.description,
    status: data.status,
    price: data.basePrice,
    compareAtPrice: data.compareAtPrice,
    trackInventory: data.trackInventory,
  };
  const res = await apiClient.post<Product>('/products', payload);
  return res.data;
}

export async function updateProduct(id: string, data: any): Promise<Product> {
  const payload = {
    name: data.name,
    slug: data.slug,
    description: data.description,
    status: data.status,
    price: data.basePrice,
    compareAtPrice: data.compareAtPrice,
    trackInventory: data.trackInventory,
  };
  const res = await apiClient.patch<Product>(`/products/${id}`, payload);
  return res.data;
}

export async function publishProduct(id: string): Promise<void> {
  await apiClient.patch(`/products/${id}/publish`);
}

export async function unpublishProduct(id: string): Promise<void> {
  await apiClient.patch(`/products/${id}/unpublish`);
}

export async function archiveProduct(id: string): Promise<void> {
  await apiClient.patch(`/products/${id}/archive`);
}

export async function restoreProduct(id: string): Promise<void> {
  await apiClient.patch(`/products/${id}/restore`);
}
