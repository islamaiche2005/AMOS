import { apiClient } from '../api-client';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  parentId?: string;
  createdAt: string;
}

export async function getCategories(): Promise<{ data: Category[]; total: number }> {
  const res = await apiClient.get<{ data: Category[]; total: number }>('/categories');
  return res.data;
}

export async function getCategory(id: string): Promise<Category | null> {
  try {
    const res = await apiClient.get<Category>(`/categories/${id}`);
    return res.data;
  } catch (error: any) {
    if (error.response?.status === 404) return null;
    throw error;
  }
}

export async function createCategory(data: any): Promise<Category> {
  const payload = {
    name: data.name,
    slug: data.slug,
    description: data.description,
    parentId: data.parentId,
  };
  const res = await apiClient.post<Category>('/categories', payload);
  return res.data;
}

export async function updateCategory(id: string, data: any): Promise<Category> {
  const payload = {
    name: data.name,
    slug: data.slug,
    description: data.description,
    parentId: data.parentId,
  };
  const res = await apiClient.patch<Category>(`/categories/${id}`, payload);
  return res.data;
}

export async function deleteCategory(id: string): Promise<void> {
  await apiClient.delete(`/categories/${id}`);
}
