import React from 'react';
import { ProductForm } from '@/components/products/ProductForm';
import { PageHeader } from '@/components/ui/PageHeader';

export default function NewProductPage() {
  return (
    <div className="space-y-6 relative pb-20">
      <PageHeader 
        title="إضافة منتج جديد" 
        description="أدخل تفاصيل المنتج لبدء بيعه في متجرك."
        breadcrumbs={[
          { label: 'المنتجات', href: '/dashboard/products' },
          { label: 'إضافة منتج' }
        ]}
      />
      
      <ProductForm />
    </div>
  );
}
