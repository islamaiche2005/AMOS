import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { CreateProductFormValues } from './schema';

interface Props {
  register: UseFormRegister<CreateProductFormValues>;
  errors: FieldErrors<CreateProductFormValues>;
}

export function BasicInfoSection({ register, errors }: Props) {
  return (
    <div className="bg-white dark:bg-surface-900 shadow-sm border border-surface-200 dark:border-surface-800 rounded-xl p-6 space-y-6">
      <h3 className="text-lg font-semibold text-surface-900 dark:text-white">المعلومات الأساسية</h3>
      
      <div>
        <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">اسم المنتج</label>
        <input
          {...register('name')}
          type="text"
          className="w-full px-3 py-2 border border-surface-300 dark:border-surface-700 rounded-lg bg-white dark:bg-surface-900 focus:ring-2 focus:ring-brand-500"
          placeholder="قميص قطني"
        />
        {errors.name && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.name.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">الرابط الدائم (Slug)</label>
        <input
          {...register('slug')}
          type="text"
          className="w-full px-3 py-2 border border-surface-300 dark:border-surface-700 rounded-lg bg-white dark:bg-surface-900 focus:ring-2 focus:ring-brand-500"
          placeholder="cotton-shirt"
        />
        {errors.slug && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.slug.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">الوصف</label>
        <textarea
          {...register('description')}
          rows={4}
          className="w-full px-3 py-2 border border-surface-300 dark:border-surface-700 rounded-lg bg-white dark:bg-surface-900 focus:ring-2 focus:ring-brand-500"
          placeholder="وصف تفصيلي للمنتج..."
        />
        {errors.description && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.description.message}</p>}
      </div>
    </div>
  );
}
