import React from 'react';
import { ProductForm } from '@/components/products/ProductForm';
import { PageHeader } from '@/components/ui/PageHeader';
import { fetchServerData } from '@/lib/server-api';
import { Product } from '@/lib/api/products';
import { notFound } from 'next/navigation';

export default async function EditProductPage({ params }: { params: { id: string } }) {
  let product: Product | null = null;
  
  try {
    product = await fetchServerData<Product>(`/products/${params.id}`);
  } catch (error) {
    // Handled by Next.js error boundary or not found if 404
  }

  if (!product) {
    notFound();
  }

  return (
    <div className="space-y-6 relative pb-20">
      <PageHeader 
        title={`تعديل المنتج: ${product.name}`}
        description="تحديث تفاصيل المنتج وأسعاره."
        breadcrumbs={[
          { label: 'المنتجات', href: '/dashboard/products' },
          { label: product.name }
        ]}
      />
      
      <ProductForm initialData={product} />
    </div>
  );
}
