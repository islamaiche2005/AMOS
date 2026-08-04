import React from 'react';
import Image from 'next/image';
import { ProductMedia } from '@/lib/api/products';
import { EmptyState } from '../ui/EmptyState';

export function MediaGallery({ media }: { media: ProductMedia[] }) {
  if (!media || media.length === 0) {
    return (
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Media</h2>
        <EmptyState title="No media" description="This product has no media attached." />
      </div>
    );
  }

  return (
    <div className="mb-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Media</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {media.map((m) => (
          <div key={m.id} className="relative aspect-square rounded-lg border border-gray-200 overflow-hidden bg-gray-50 flex items-center justify-center">
            <Image 
              src={m.url} 
              alt={m.altText || 'Product Media'} 
              fill
              className="object-cover" 
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
            />
            {m.isPrimary && (
              <span className="absolute top-2 left-2 bg-blue-600 text-white text-xs px-2 py-1 rounded-md">Primary</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
