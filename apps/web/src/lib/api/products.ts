import { apiClient } from '../api-client';

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
export interface ProductStock { onHand: number; available: number; reserved: number; allocated: number; damaged: number }
export interface ProductVariant {
  id: string;
  name: string | null;
  sku: string | null;
  barcode: string | null;
  color: string | null;
  size: string | null;
  price: string;
  compareAtPrice: string | null;
  costPrice: string | null;
  weight: string | null;
  isActive: boolean;
  position: number;
  inventory: Array<ProductStock & {
    id: string;
    status: string;
    warehouse: { id: string; name: string; code: string; isActive: boolean; operationalStatus: string };
  }>;
  stock: ProductStock;
}
export interface ProductMedia { id: string; url: string; altText: string; position: number; isPrimary?: boolean; manageable?: boolean }
export interface UploadedProductMedia extends ProductMedia {
  productMediaId: string;
  storageDriver: string;
}
export interface Product {
  id: string;
  tenantId: string;
  storeId: string;
  store: { id: string; name: string; slug: string };
  name: string;
  slug: string;
  description: string | null;
  shortDescription: string | null;
  status: ProductStatus;
  visibility: string;
  publishedAt: string | null;
  trackInventory: boolean;
  sku: string | null;
  barcode: string | null;
  price: string;
  compareAtPrice: string | null;
  costPrice: string | null;
  weight: string | null;
  priceSummary: { min: string; max: string; currency: 'DZD' };
  variantCount: number;
  variants: ProductVariant[];
  media: ProductMedia[];
  stock: ProductStock;
  createdAt: string;
  updatedAt: string;
}
export interface ProductListResponse {
  items: Product[];
  meta: { total: number; page: number; limit: number; totalPages: number };
  summary: { total: number; active: number; draft: number; archived: number; lowStock: number };
}
export interface ProductInput {
  name: string;
  slug?: string;
  description?: string;
  shortDescription?: string;
  status: ProductStatus;
  sku?: string;
  barcode?: string;
  price: number;
  compareAtPrice?: number;
  costPrice?: number;
  weight?: number;
  trackInventory: boolean;
}
export interface VariantInput {
  name?: string;
  sku?: string;
  barcode?: string;
  color?: string;
  size?: string;
  priceOverride?: number;
  weight?: number;
  isActive?: boolean;
  stockQuantity?: number;
  reservedQuantity?: number;
}

const productBase = (storeId: string) => `/stores/${encodeURIComponent(storeId)}/products`;

export async function getProducts(storeId: string, params: Record<string, unknown> = {}) {
  const response = await apiClient.get<ProductListResponse>(productBase(storeId), { params });
  return response.data;
}
export async function getProduct(storeId: string, productId: string) {
  const response = await apiClient.get<Product>(`${productBase(storeId)}/${encodeURIComponent(productId)}`);
  return response.data;
}
export async function createProduct(storeId: string, input: ProductInput) {
  const response = await apiClient.post<Product>(productBase(storeId), input);
  return response.data;
}
export async function updateProduct(storeId: string, productId: string, input: Partial<ProductInput>) {
  const response = await apiClient.patch<Product>(`${productBase(storeId)}/${encodeURIComponent(productId)}`, input);
  return response.data;
}
export async function archiveProduct(storeId: string, productId: string) {
  await apiClient.delete(`${productBase(storeId)}/${encodeURIComponent(productId)}`);
}
export async function uploadProductMedia(
  storeId: string,
  productId: string,
  file: File,
  altText?: string,
) {
  const form = new FormData();
  form.append('file', file);
  if (altText?.trim()) form.append('altText', altText.trim());
  const response = await apiClient.post<UploadedProductMedia>(
    `${productBase(storeId)}/${encodeURIComponent(productId)}/media/upload`,
    form,
  );
  return response.data;
}
export async function setProductPrimaryMedia(storeId: string, productId: string, mediaId: string) {
  await apiClient.patch(`${productBase(storeId)}/${encodeURIComponent(productId)}/media/featured`, { mediaId });
}
export async function reorderProductMedia(storeId: string, productId: string, mediaIds: string[]) {
  await apiClient.patch(`${productBase(storeId)}/${encodeURIComponent(productId)}/media/order`, { mediaIds });
}
export async function detachProductMedia(storeId: string, productId: string, mediaId: string) {
  await apiClient.delete(`${productBase(storeId)}/${encodeURIComponent(productId)}/media/${encodeURIComponent(mediaId)}`);
}
export async function createVariant(storeId: string, productId: string, input: VariantInput) {
  const response = await apiClient.post<ProductVariant>(
    `${productBase(storeId)}/${encodeURIComponent(productId)}/variants`,
    { stockQuantity: 0, reservedQuantity: 0, ...input },
  );
  return response.data;
}
export async function updateVariant(storeId: string, productId: string, variantId: string, input: VariantInput) {
  const response = await apiClient.patch<ProductVariant>(
    `${productBase(storeId)}/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}`,
    input,
  );
  return response.data;
}
