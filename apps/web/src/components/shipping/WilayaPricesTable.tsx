'use client';

import React, { useCallback, useState, useEffect } from 'react';
import { DataTable } from '../ui/DataTable';
import { Save } from 'lucide-react';
import { shippingApi } from '../../lib/api/shipping';
import { ShippingRate } from '../../types/shipping';
import { useStoreContext } from '../layout/StoreContext';

interface WilayaPricesTableProps {
  companyId: string;
}

export function WilayaPricesTable({ companyId }: WilayaPricesTableProps) {
  const { selectedStoreId, isLoading: isStoreLoading } = useStoreContext();
  const [data, setData] = useState<ShippingRate[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRates = useCallback(async (storeId: string) => {
    setLoading(true);
    try {
      const response = await shippingApi.getRates(storeId, companyId);
      setData(response);
    } catch (error) {
      console.error('Failed to fetch shipping rates:', error);
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    setData([]);
    if (selectedStoreId) void fetchRates(selectedStoreId);
    else setLoading(false);
  }, [fetchRates, selectedStoreId]);

  const handleUpdateRate = async (rateId: string, updates: Partial<ShippingRate>) => {
    if (!selectedStoreId) return;
    try {
      await shippingApi.updateRate(selectedStoreId, companyId, rateId, updates);
      void fetchRates(selectedStoreId);
    } catch (error) {
      alert('Failed to update rate');
    }
  };

  const columns = [
    {
      id: 'wilaya',
      header: 'Wilaya',
      cell: (item: any) => (
        <span className="font-medium text-gray-900 dark:text-white">
          {item.wilaya?.code} - {item.wilaya?.nameFr}
        </span>
      ),
    },
    {
      id: 'home',
      header: 'Home Delivery',
      cell: (item: ShippingRate) => (
        <div className="flex gap-2 items-center">
          <input 
            type="number" 
            defaultValue={item.homeDeliveryPrice}
            onBlur={(e) => handleUpdateRate(item.id, { homeDeliveryPrice: parseFloat(e.target.value) })}
            className="w-24 p-1 border rounded text-sm dark:bg-surface-800 dark:border-surface-600"
          />
          <span className="text-sm">DZD</span>
          <input 
            type="checkbox"
            checked={item.homeDeliveryEnabled}
            onChange={(e) => handleUpdateRate(item.id, { homeDeliveryEnabled: e.target.checked })}
            className="ml-2"
            title="Enable/Disable Home Delivery"
          />
        </div>
      ),
    },
    {
      id: 'desk',
      header: 'Desk Delivery',
      cell: (item: ShippingRate) => (
        <div className="flex gap-2 items-center">
          <input 
            type="number" 
            defaultValue={item.officeDeliveryPrice}
            onBlur={(e) => handleUpdateRate(item.id, { officeDeliveryPrice: parseFloat(e.target.value) })}
            className="w-24 p-1 border rounded text-sm dark:bg-surface-800 dark:border-surface-600"
          />
          <span className="text-sm">DZD</span>
          <input 
            type="checkbox"
            checked={item.officeDeliveryEnabled}
            onChange={(e) => handleUpdateRate(item.id, { officeDeliveryEnabled: e.target.checked })}
            className="ml-2"
            title="Enable/Disable Desk Delivery"
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Create Rate Form */}
      <div className="bg-white dark:bg-surface-900 p-4 rounded-lg shadow-sm border border-surface-200 dark:border-surface-700">
        <h3 className="text-lg font-medium mb-4">Add Wilaya Pricing</h3>
        <form 
          className="flex flex-wrap gap-4 items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.target as HTMLFormElement;
            const wilayaId = (form.elements.namedItem('wilayaId') as HTMLInputElement).value;
            const home = parseFloat((form.elements.namedItem('homePrice') as HTMLInputElement).value);
            const desk = parseFloat((form.elements.namedItem('deskPrice') as HTMLInputElement).value);
            
            if (!wilayaId || isNaN(home) || isNaN(desk)) return;
            
            try {
              if (!selectedStoreId) return;
              await shippingApi.createRate(selectedStoreId, companyId, {
                wilayaId,
                homeDeliveryPrice: home,
                officeDeliveryPrice: desk,
                homeDeliveryEnabled: true,
                officeDeliveryEnabled: true
              });
              form.reset();
              void fetchRates(selectedStoreId);
            } catch (err) {
              alert('Failed to add Wilaya Pricing (may already exist)');
            }
          }}
        >
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Wilaya UUID</label>
            <input name="wilayaId" type="text" required className="mt-1 w-64 p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Home Price (DZD)</label>
            <input name="homePrice" type="number" required className="mt-1 w-32 p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Desk Price (DZD)</label>
            <input name="deskPrice" type="number" required className="mt-1 w-32 p-2 border rounded" />
          </div>
          <button type="submit" disabled={!selectedStoreId || isStoreLoading} className="bg-brand-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-brand-700 h-[42px] disabled:opacity-50">
            Add Pricing
          </button>
        </form>
      </div>

      {!selectedStoreId && !isStoreLoading ? (
        <div className="rounded-lg border p-8 text-center text-surface-500">Select a Store to manage its shipping rates.</div>
      ) : <div className="bg-white dark:bg-surface-900 rounded-lg shadow-sm border border-surface-200 dark:border-surface-700">
        <DataTable
          columns={columns}
          data={data}
          isLoading={loading || isStoreLoading}
          rowKey="id"
        />
      </div>}
    </div>
  );
}
