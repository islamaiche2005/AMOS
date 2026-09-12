'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { DataTable } from '../ui/DataTable';
import { Settings, CheckCircle, XCircle } from 'lucide-react';
import { shippingApi } from '../../lib/api/shipping';
import { ShippingCompany } from '../../types/shipping';
import { useStoreContext } from '../layout/StoreContext';

export function ShippingCompaniesTable() {
  const router = useRouter();
  const { selectedStoreId, isLoading: isStoreLoading } = useStoreContext();
  const [data, setData] = useState<ShippingCompany[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCompanies = async (storeId: string) => {
    setLoading(true);
    try {
      const response = await shippingApi.getCompanies(storeId);
      setData(response);
    } catch (error) {
      console.error('Failed to fetch shipping companies:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setData([]);
    if (selectedStoreId) void fetchCompanies(selectedStoreId);
    else setLoading(false);
  }, [selectedStoreId]);

  const handleToggleStatus = async (company: ShippingCompany) => {
    if (!selectedStoreId) return;
    try {
      await shippingApi.updateCompany(selectedStoreId, company.id, { isActive: !company.isActive });
      void fetchCompanies(selectedStoreId);
    } catch (error) {
      alert('Failed to update status');
    }
  };

  const columns = [
    {
      id: 'name',
      header: 'Name',
      cell: (item: ShippingCompany) => (
        <span className="font-medium text-gray-900 dark:text-white">{item.displayName}</span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (item: ShippingCompany) => (
        <button 
          onClick={() => handleToggleStatus(item)}
          className="flex items-center gap-1 text-sm font-medium focus:outline-none"
        >
          {item.isActive ? (
            <span className="text-green-600 flex items-center gap-1"><CheckCircle className="h-4 w-4" /> Active</span>
          ) : (
            <span className="text-gray-500 flex items-center gap-1"><XCircle className="h-4 w-4" /> Disabled</span>
          )}
        </button>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: (item: ShippingCompany) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push(`/dashboard/shipping/${item.id}`)}
            className="p-1.5 text-gray-500 hover:text-brand-600 transition-colors bg-gray-50 rounded-md hover:bg-brand-50"
            title="Configure Wilaya Prices & API"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Basic Create Form */}
      <div className="bg-white dark:bg-surface-900 p-4 rounded-lg shadow-sm border border-surface-200 dark:border-surface-700">
        <h3 className="text-lg font-medium mb-4">Add Shipping Company</h3>
        <form 
          className="flex gap-4 items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.target as HTMLFormElement;
            const code = (form.elements.namedItem('code') as HTMLInputElement).value;
            const name = (form.elements.namedItem('name') as HTMLInputElement).value;
            if (!selectedStoreId || !code || !name) return;
            try {
              await shippingApi.createCompany(selectedStoreId, { code, displayName: name, isActive: true });
              form.reset();
              void fetchCompanies(selectedStoreId);
            } catch (err) {
              alert('Failed to create company (may already exist)');
            }
          }}
        >
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Provider Code (e.g. YALIDINE)</label>
            <input name="code" type="text" required className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-500 focus:ring-brand-500 sm:text-sm p-2 border" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Display Name</label>
            <input name="name" type="text" required className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-500 focus:ring-brand-500 sm:text-sm p-2 border" />
          </div>
          <button type="submit" disabled={!selectedStoreId || isStoreLoading} className="bg-brand-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-brand-700 h-[38px] disabled:opacity-50">
            Add Company
          </button>
        </form>
      </div>

      {!selectedStoreId && !isStoreLoading ? (
        <div className="rounded-lg border p-8 text-center text-surface-500">Select a Store to manage its shipping companies.</div>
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
