'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { createCategory, updateCategory, deleteCategory, Category } from '@/lib/api/categories';
import { categorySchema, CategoryFormValues } from './schema';
import { Save, X, Trash } from 'lucide-react';

interface Props {
  initialData?: Category;
}

export function CategoryForm({ initialData }: Props) {
  const router = useRouter();
  const [globalError, setGlobalError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  
  const isEditing = !!initialData;
  
  const { 
    register, 
    handleSubmit, 
    formState: { errors, isSubmitting } 
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: initialData ? {
      name: initialData.name,
      slug: initialData.slug,
      description: initialData.description || '',
      parentId: initialData.parentId || null,
    } : {
      name: '',
      slug: '',
      description: '',
      parentId: null,
    }
  });

  const onSubmit = async (data: CategoryFormValues) => {
    setGlobalError('');
    try {
      if (isEditing && initialData) {
        await updateCategory(initialData.id, data);
        router.push('/dashboard/categories');
      } else {
        await createCategory(data);
        router.push('/dashboard/categories');
      }
      router.refresh();
    } catch (err: any) {
      setGlobalError(err.response?.data?.message || 'حدث خطأ أثناء حفظ الفئة');
    }
  };

  const handleDelete = async () => {
    if (!initialData || !confirm('هل أنت متأكد من حذف هذه الفئة؟')) return;
    
    setIsDeleting(true);
    setGlobalError('');
    try {
      await deleteCategory(initialData.id);
      router.push('/dashboard/categories');
      router.refresh();
    } catch (err: any) {
      setGlobalError(err.response?.data?.message || 'حدث خطأ أثناء حذف الفئة');
      setIsDeleting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-white">
            {isEditing ? 'تعديل الفئة' : 'إضافة فئة جديدة'}
          </h1>
          <p className="text-sm text-surface-500 mt-1">
            {isEditing ? 'تعديل بيانات الفئة الحالية' : 'أدخل بيانات الفئة الجديدة للكتالوج الخاص بك'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="btn-secondary"
            disabled={isSubmitting || isDeleting}
          >
            <X className="w-4 h-4 ml-2" />
            إلغاء
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting || isDeleting}
          >
            <Save className="w-4 h-4 ml-2" />
            {isSubmitting ? 'جاري الحفظ...' : 'حفظ الفئة'}
          </button>
        </div>
      </div>

      {globalError && (
        <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-4 rounded-lg text-sm">
          {globalError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6">
            <h3 className="text-lg font-medium text-surface-900 dark:text-white mb-4">المعلومات الأساسية</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">
                  اسم الفئة <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register('name')}
                  className={`input-field ${errors.name ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : ''}`}
                  placeholder="مثال: إلكترونيات"
                  dir="auto"
                />
                {errors.name && <p className="mt-1 text-sm text-red-500">{errors.name.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">
                  الرابط (Slug)
                </label>
                <input
                  type="text"
                  {...register('slug')}
                  className="input-field"
                  placeholder="سيتم إنشاؤه تلقائياً إذا ترك فارغاً"
                  dir="ltr"
                />
                <p className="mt-1 text-xs text-surface-500">يستخدم في روابط المتجر. يجب أن يكون فريداً.</p>
                {errors.slug && <p className="mt-1 text-sm text-red-500">{errors.slug.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">
                  الوصف
                </label>
                <textarea
                  {...register('description')}
                  rows={4}
                  className="input-field"
                  placeholder="وصف مختصر للفئة..."
                  dir="auto"
                />
                {errors.description && <p className="mt-1 text-sm text-red-500">{errors.description.message}</p>}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {isEditing && (
            <div className="card p-6 border-red-200 dark:border-red-900/50">
              <h3 className="text-lg font-medium text-red-600 dark:text-red-400 mb-4">منطقة الخطر</h3>
              <p className="text-sm text-surface-500 mb-4">
                حذف هذه الفئة إجراء لا يمكن التراجع عنه.
              </p>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting || isSubmitting}
                className="w-full flex items-center justify-center px-4 py-2 border border-red-600 text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
              >
                <Trash className="w-4 h-4 ml-2" />
                {isDeleting ? 'جاري الحذف...' : 'حذف الفئة'}
              </button>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
