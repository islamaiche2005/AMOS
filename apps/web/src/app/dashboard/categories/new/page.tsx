import { Metadata } from 'next';
import { CategoryForm } from '@/components/categories/CategoryForm';

export const metadata: Metadata = {
  title: 'إضافة فئة جديدة | AMOS',
};

export default function NewCategoryPage() {
  return (
    <div className="max-w-5xl mx-auto">
      <CategoryForm />
    </div>
  );
}
