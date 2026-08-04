'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Product } from '@/lib/api/products';
import dynamic from 'next/dynamic';
import { ProductStatusBadge } from './ProductStatusBadge';

const ConfirmDialog = dynamic(
  () => import('../ui/ConfirmDialog').then((mod) => mod.ConfirmDialog),
  { ssr: false }
);
import { publishProduct, unpublishProduct, archiveProduct, restoreProduct } from '@/lib/api/products';

export function ProductHeader({ product }: { product: Product }) {
  const router = useRouter();
  const [isPublishing, setIsPublishing] = useState(false);
  const [isDialogOpem, setIsDialogOpen] = useState(false);
  const [dialogAction, setDialogAction] = useState<'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE' | 'RESTORE' | null>(null);

  const handleAction = async () => {
    if (!dialogAction) return;
    setIsPublishing(true);
    try {
      if (dialogAction === 'PUBLISH') await publishProduct(product.id);
      if (dialogAction === 'UNPUBLISH') await unpublishProduct(product.id);
      if (dialogAction === 'ARCHIVE') await archiveProduct(product.id);
      if (dialogAction === 'RESTORE') await restoreProduct(product.id);
      
      router.refresh(); // Refresh RSC data
    } catch (e) {
      console.error(e);
      alert(`Failed to ${dialogAction.toLowerCase()} product.`);
    } finally {
      setIsPublishing(false);
      setIsDialogOpen(false);
    }
  };

  const openDialog = (action: 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE' | 'RESTORE') => {
    setDialogAction(action);
    setIsDialogOpen(true);
  };

  return (
    <>
      <div className="flex items-center justify-between bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>
            <ProductStatusBadge status={product.status} />
          </div>
          <p className="text-sm text-gray-500">ID: {product.id} • Type: {product.type}</p>
        </div>

        <div className="flex items-center gap-3">
          {product.status === 'DRAFT' && (
            <button onClick={() => openDialog('PUBLISH')} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md">
              Publish Product
            </button>
          )}
          {product.status === 'ACTIVE' && (
            <button onClick={() => openDialog('UNPUBLISH')} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-md">
              Unpublish
            </button>
          )}
          {product.status !== 'ARCHIVED' && (
            <button onClick={() => openDialog('ARCHIVE')} className="px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-200 hover:bg-red-50 rounded-md">
              Archive
            </button>
          )}
          {product.status === 'ARCHIVED' && (
            <button onClick={() => openDialog('RESTORE')} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-md">
              Restore
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={isDialogOpem}
        title={dialogAction ? `تأكيد ${dialogAction}` : 'تأكيد'}
        description={`هل أنت متأكد من رغبتك في تنفيذ هذا الإجراء على المنتج؟`}
        onConfirm={handleAction}
        onCancel={() => setIsDialogOpen(false)}
        loading={isPublishing}
        variant={
          dialogAction === 'ARCHIVE' ? 'danger' :
          dialogAction === 'UNPUBLISH' ? 'warning' :
          dialogAction === 'PUBLISH' ? 'success' : 'info'
        }
      />
    </>
  );
}
