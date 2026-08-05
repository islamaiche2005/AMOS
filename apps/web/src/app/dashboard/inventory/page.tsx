'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../../components/ui/PageHeader';
import { InventoryTable } from '../../../components/inventory/InventoryTable';
import { inventoryApi, InventoryItem } from '../../../lib/api/inventory';
import { LoadingState } from '../../../components/ui/LoadingState';
import { ErrorState } from '../../../components/ui/ErrorState';

export default function InventoryPage() {
  const [data, setData] = useState<InventoryItem[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchInventory = useCallback(async (page: number = 1) => {
    try {
      setLoading(true);
      setError(null);
      const res = await inventoryApi.getInventoryList({ page, limit: 10 });
      setData(res.items || []);
      setMeta(res.meta || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (err: any) {
      setError('Failed to load inventory.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  if (loading && data.length === 0) return <LoadingState text="Loading inventory..." />;
  if (error) return <ErrorState title="Error" message={error} onRetry={() => fetchInventory(meta.page)} />;

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Inventory" 
        description="Manage stock levels, availability, and reservations across your catalog." 
      />
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        <InventoryTable 
          data={data} 
          meta={meta} 
          onPageChange={(page) => fetchInventory(page)} 
        />
      </div>
    </div>
  );
}
