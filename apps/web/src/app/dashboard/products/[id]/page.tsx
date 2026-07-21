import React from 'react';
import { notFound } from 'next/navigation';
import { getProduct } from '@/lib/api/products';
import { ProductHeader } from '@/components/products/ProductHeader';
import { ProductDetails } from '@/components/products/ProductDetails';
import { VariantsTable } from '@/components/products/VariantsTable';
import { MediaGallery } from '@/components/products/MediaGallery';

interface PageProps {
  params: { id: string };
}

export default async function ProductDetailsPage({ params }: PageProps) {
  try {
    const product = await getProduct(params.id);
    
    if (!product) {
      notFound();
    }

    return (
      <div className="max-w-7xl mx-auto p-6">
        <ProductHeader product={product} />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <ProductDetails product={product} />
            <VariantsTable variants={product.variants} />
          </div>
          
          <div className="lg:col-span-1">
            <MediaGallery media={product.media} />
            
            {/* Future hooks for other domain associations */}
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 mt-6">
              <h3 className="text-sm font-medium text-gray-900 mb-2">Inventory Overview</h3>
              <p className="text-xs text-gray-500 italic">Inventory integration coming soon.</p>
            </div>
          </div>
        </div>
      </div>
    );
  } catch (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 text-red-900 p-4 rounded-md">
          Failed to load product details. Ensure the API is running.
        </div>
      </div>
    );
  }
}
