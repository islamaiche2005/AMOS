import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { CreateProductFormValues } from './schema';

interface Props {
  register: UseFormRegister<CreateProductFormValues>;
  errors: FieldErrors<CreateProductFormValues>;
}

export function PricingSection({ register, errors }: Props) {
  return (
    <div className="bg-white dark:bg-surface-900 shadow-sm border border-surface-200 dark:border-surface-800 rounded-xl p-6 space-y-6">
      <h3 className="text-lg font-semibold text-surface-900 dark:text-white">التسعير</h3>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">السعر الأساسي</label>
          <div className="relative">
            <input
              {...register('basePrice')}
              type="number"
              step="0.01"
              className="w-full px-3 py-2 border border-surface-300 dark:border-surface-700 rounded-lg bg-white dark:bg-surface-900 focus:ring-2 focus:ring-brand-500 pr-12"
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-surface-500">
              DZD
            </div>
          </div>
          {errors.basePrice && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.basePrice.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">السعر قبل الخصم (اختياري)</label>
          <div className="relative">
            <input
              {...register('compareAtPrice')}
              type="number"
              step="0.01"
              className="w-full px-3 py-2 border border-surface-300 dark:border-surface-700 rounded-lg bg-white dark:bg-surface-900 focus:ring-2 focus:ring-brand-500 pr-12"
            />
             <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-surface-500">
              DZD
            </div>
          </div>
          {errors.compareAtPrice && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.compareAtPrice.message}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          {...register('isTaxable')}
          type="checkbox"
          id="isTaxable"
          className="w-4 h-4 rounded border-surface-300 text-brand-600 focus:ring-brand-600"
        />
        <label htmlFor="isTaxable" className="text-sm font-medium text-surface-700 dark:text-surface-300">
          خاضع للضريبة
        </label>
      </div>
    </div>
  );
}
