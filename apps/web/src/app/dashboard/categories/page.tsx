import { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { fetchServerData } from '@/lib/server-api';
import { CategoriesTable } from '@/components/categories/CategoriesTable';

export const metadata: Metadata = {
  title: 'الفئات | AMOS',
  description: 'إدارة فئات المنتجات',
};

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const query = new URLSearchParams();
  
  if (searchParams.page) query.append('page', searchParams.page as string);
  if (searchParams.search) query.append('search', searchParams.search as string);
  if (searchParams.sort) query.append('sort', searchParams.sort as string);
  if (searchParams.dir) query.append('dir', searchParams.dir as string);

  const queryString = query.toString();
  const data = await fetchServerData(`/categories${queryString ? `?${queryString}` : ''}`);

  const defaultData: any = { items: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0 } };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-white">الفئات</h1>
          <p className="text-sm text-surface-500 mt-1">إدارة فئات وتصنيفات الكتالوج الخاص بك</p>
        </div>
        <Link 
          href="/dashboard/categories/new" 
          className="btn-primary"
        >
          <Plus className="w-5 h-5 ml-2" />
          إضافة فئة
        </Link>
      </div>

      {/* Categories Table */}
      <CategoriesTable data={data || defaultData} />
    </div>
  );
}
