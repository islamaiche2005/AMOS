'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { InventoryMovementsTable } from '../../../../components/inventory/InventoryMovementsTable';
import { AdjustStockModal } from '../../../../components/inventory/AdjustStockModal';
import { inventoryApi, InventoryMovement } from '../../../../lib/api/inventory';
import { LoadingState } from '../../../../components/ui/LoadingState';
import { ErrorState } from '../../../../components/ui/ErrorState';
import { useSearchParams } from 'next/navigation';
import { PencilLine, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function InventoryDetailsPage({ params }: { params: { id: string } }) {
  const searchParams = useSearchParams();
  const showAdjustModal = searchParams.get('adjust') === 'true';

  const [data, setData] = useState<InventoryMovement[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isAdjustModalOpen, setAdjustModalOpen] = useState(showAdjustModal);

  const fetchMovements = useCallback(async (page: number = 1) => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryApi.getInventoryMovements(params.id, { page, limit: 10 });
      setData(res.items || []);
      setMeta(res.meta || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (err: any) {
      setError('Failed to load stock movements.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href="/dashboard/inventory" className="text-gray-500 hover:text-gray-900">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <PageHeader 
            title="Stock Movement History" 
            description="View historical stock changes and adjustments." 
          />
        </div>
        <button
          onClick={() => setAdjustModalOpen(true)}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
        >
          <PencilLine className="w-4 h-4 mr-2" />
          Adjust Stock
        </button>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        {loading && data.length === 0 ? (
          <LoadingState text="Loading movements..." />
        ) : error ? (
          <ErrorState title="Error" message={error} onRetry={() => fetchMovements(meta.page)} />
        ) : (
          <InventoryMovementsTable 
            data={data} 
            meta={meta} 
            onPageChange={(page) => fetchMovements(page)} 
          />
        )}
      </div>

      <AdjustStockModal
        inventoryId={params.id}
        isOpen={isAdjustModalOpen}
        onClose={() => setAdjustModalOpen(false)}
        onSuccess={() => fetchMovements(1)}
      />
    </div>
  );
}
