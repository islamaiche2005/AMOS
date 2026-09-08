import React from 'react';
import { Product } from '@/lib/api/products';

export function ProductDetails({ product }: { product: Product }) {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Product Details</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className="text-sm font-medium text-gray-500 mb-1">Description</h3>
          <p className="text-sm text-gray-900">{product.description || 'No description provided.'}</p>
        </div>
        
        <div>
          <h3 className="text-sm font-medium text-gray-500 mb-1">Pricing</h3>
          <div className="text-sm text-gray-900">
            <p>Base Price: {product.priceSummary.min} {product.priceSummary.currency}</p>
            {product.compareAtPrice && (
              <p className="text-gray-500 line-through">Compare at: {product.compareAtPrice} {product.priceSummary.currency}</p>
            )}
            <p>Store: {product.store.name}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
