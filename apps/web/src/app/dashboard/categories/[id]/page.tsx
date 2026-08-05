import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fetchServerData } from '@/lib/server-api';
import { CategoryForm } from '@/components/categories/CategoryForm';
import { Category } from '@/lib/api/categories';

export const metadata: Metadata = {
  title: 'تعديل الفئة | AMOS',
};

export default async function EditCategoryPage({ params }: { params: { id: string } }) {
  const category = await fetchServerData<Category>(`/categories/${params.id}`);

  if (!category) {
    notFound();
  }

  return (
    <div className="max-w-5xl mx-auto">
      <CategoryForm initialData={category} />
    </div>
  );
}
