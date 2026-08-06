'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { DataTable } from '../ui/DataTable';
import { Eye } from 'lucide-react';
import { customersApi } from '../../lib/api/customers';
import { CustomerResponseDto } from '../../types/customers';
import { PaginatedData } from '../../lib/server-api';

interface CustomersTableProps {
  initialData: PaginatedData<CustomerResponseDto>;
}

export function CustomersTable({ initialData }: CustomersTableProps) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(initialData.meta.page);
  const [search, setSearch] = useState('');

  const fetchCustomers = async (currentPage: number, currentSearch: string) => {
    setLoading(true);
    try {
      const response = await customersApi.getCustomers({ page: currentPage, limit: 10, search: currentSearch });
      setData(response);
    } catch (error) {
      console.error('Failed to fetch customers:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (page === initialData.meta.page && !search) return;
    const timer = setTimeout(() => {
      fetchCustomers(page, search);
    }, 300);
    return () => clearTimeout(timer);
  }, [page, search, initialData.meta.page]);

  const columns = [
    {
      id: 'name',
      header: 'Name',
      cell: (item: CustomerResponseDto) => (
        <span className="font-medium text-gray-900">{item.firstName} {item.lastName || ''}</span>
      ),
    },
    {
      id: 'phone',
      header: 'Phone',
      cell: (item: CustomerResponseDto) => item.phonePrimary,
    },
    {
      id: 'wilaya',
      header: 'Wilaya',
      cell: (item: CustomerResponseDto) => {
        const wilayaName = (item as any).addresses?.[0]?.wilaya?.name;
        return wilayaName || 'N/A';
      }
    },
    {
      id: 'orders',
      header: 'Orders',
      cell: (item: CustomerResponseDto) => item.orderCount,
    },
    {
      id: 'totalSpent',
      header: 'Total Spent',
      cell: (item: CustomerResponseDto) => `${Number(item.totalSpent || 0).toLocaleString()} DZD`,
    },
    {
      id: 'lastOrder',
      header: 'Last Order',
      cell: (item: CustomerResponseDto) => item.lastOrderAt ? new Date(item.lastOrderAt).toLocaleDateString() : 'N/A',
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: (item: CustomerResponseDto) => (
        <button
          onClick={() => router.push(`/dashboard/customers/${item.id}`)}
          className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
          title="View Details"
        >
          <Eye className="w-5 h-5" />
        </button>
      ),
    }
  ];

  return (
    <DataTable
      columns={columns}
      data={data.items}
      rowKey="id"
      serverPagination={true}
      page={page}
      totalPages={Math.ceil(data.meta.total / data.meta.limit)}
      onPageChange={setPage}
    />
  );
}
