import React from 'react';
import { getProducts } from '@/lib/api/products';
import { ProductsTable } from '@/components/products/ProductsTable';

export default async function ProductsPage() {
  try {
    const { data } = await getProducts();
    
    return (
      <div className="max-w-7xl mx-auto p-6">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Products</h1>
          <p className="mt-1 text-sm text-gray-500">Manage your product catalog, pricing, and variants.</p>
        </div>
        
        <ProductsTable products={data} />
      </div>
    );
  } catch (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 text-red-900 p-4 rounded-md">
          Failed to load products. Ensure the API is running.
        </div>
      </div>
    );
  }
}
