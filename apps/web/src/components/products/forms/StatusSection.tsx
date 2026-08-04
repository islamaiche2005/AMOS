import React from 'react';
import { UseFormRegister } from 'react-hook-form';
import { CreateProductFormValues } from './schema';

interface Props {
  register: UseFormRegister<CreateProductFormValues>;
}

export function StatusSection({ register }: Props) {
  return (
    <div className="bg-white dark:bg-surface-900 shadow-sm border border-surface-200 dark:border-surface-800 rounded-xl p-6 space-y-6">
      <h3 className="text-lg font-semibold text-surface-900 dark:text-white">الحالة والتنظيم</h3>
      
      <div>
        <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">حالة المنتج</label>
        <select
          {...register('status')}
          className="w-full px-3 py-2 border border-surface-300 dark:border-surface-700 rounded-lg bg-white dark:bg-surface-900 focus:ring-2 focus:ring-brand-500"
        >
          <option value="DRAFT">مسودة (مخفي)</option>
          <option value="ACTIVE">نشط (مرئي للعملاء)</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">نوع المنتج</label>
        <select
          {...register('type')}
          className="w-full px-3 py-2 border border-surface-300 dark:border-surface-700 rounded-lg bg-white dark:bg-surface-900 focus:ring-2 focus:ring-brand-500"
        >
          <option value="PHYSICAL">منتج مادي</option>
          <option value="DIGITAL">منتج رقمي</option>
          <option value="SERVICE">خدمة</option>
        </select>
      </div>
    </div>
  );
}
