'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { createProduct, updateProduct, Product } from '@/lib/api/products';
import { createProductSchema, CreateProductFormValues } from './forms/schema';

// Form Sections
import { BasicInfoSection } from './forms/BasicInfoSection';
import { PricingSection } from './forms/PricingSection';
import { MediaSection } from './forms/MediaSection';
import { StatusSection } from './forms/StatusSection';
import { Save, X } from 'lucide-react';

interface Props {
  initialData?: Product;
}

export function ProductForm({ initialData }: Props) {
  const router = useRouter();
  const [globalError, setGlobalError] = useState('');
  
  const isEditing = !!initialData;
  
  const { 
    register, 
    handleSubmit, 
    formState: { errors, isSubmitting } 
  } = useForm<CreateProductFormValues>({
    resolver: zodResolver(createProductSchema),
    defaultValues: initialData ? {
      name: initialData.name,
      slug: initialData.slug,
      description: initialData.description || '',
      type: (initialData.type as any) || 'PHYSICAL',
      status: (initialData.status as any) || 'DRAFT',
      basePrice: initialData.pricing?.basePrice || 0,
      currency: initialData.pricing?.currency || 'DZD',
      compareAtPrice: initialData.pricing?.compareAtPrice,
      isTaxable: initialData.pricing?.isTaxable ?? true,
      trackInventory: false,
    } : {
      type: 'PHYSICAL',
      status: 'DRAFT',
      currency: 'DZD',
      basePrice: 0,
      isTaxable: true,
      trackInventory: false,
    }
  });

  const onSubmit = async (data: CreateProductFormValues) => {
    setGlobalError('');
    try {
      if (isEditing && initialData) {
        await updateProduct(initialData.id, data);
        router.push(`/dashboard/products/${initialData.id}`);
      } else {
        const product = await createProduct(data);
        router.push(`/dashboard/products/${product.id}`);
      }
    } catch (e: any) {
      console.error('Failed to save product:', e);
      setGlobalError(e.response?.data?.message || 'حدث خطأ أثناء حفظ المنتج. يرجى المحاولة مرة أخرى.');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {globalError && (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg border border-red-100 flex items-center">
          <span className="text-sm font-medium">{globalError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-6">
          <BasicInfoSection register={register} errors={errors} />
          <MediaSection />
          <PricingSection register={register} errors={errors} />
          
          {/* Extensibility Hooks: 
              - <VariantsSection /> 
          */}
        </div>

        {/* Sidebar Column */}
        <div className="space-y-6">
          <StatusSection register={register} />
          
          {/* Extensibility Hooks:
              - <InventorySection />
              - <CategoriesSection />
          */}
        </div>
      </div>

      {/* Floating Action Bar */}
      <div className="sticky bottom-0 z-10 flex justify-end gap-3 p-4 bg-white dark:bg-surface-900 border-t border-surface-200 dark:border-surface-800 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] rounded-t-xl -mx-4 sm:mx-0">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-surface-700 bg-white border border-surface-300 rounded-lg hover:bg-surface-50 focus:outline-none focus:ring-2 focus:ring-brand-500"
          disabled={isSubmitting}
        >
          <X className="w-4 h-4 ml-2" />
          إلغاء
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-brand-600 border border-transparent rounded-lg hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
        >
          {isSubmitting ? (
            <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          ) : (
            <Save className="w-4 h-4 ml-2" />
          )}
          {isSubmitting ? 'جاري الحفظ...' : isEditing ? 'حفظ التعديلات' : 'حفظ المنتج'}
        </button>
      </div>
    </form>
  );
}
