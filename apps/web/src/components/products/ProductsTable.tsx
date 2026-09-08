'use client';

import React, { useMemo } from 'react';
import Image from 'next/image';
import { Product } from '@/lib/api/products';
import { DataTable, ColumnDef } from '../ui/DataTable';
import { useTableParams } from '@/hooks/useTableParams';
import { PackageSearch, MoreVertical, Search } from 'lucide-react';
import { PaginatedData } from '@/lib/server-api';
import { EmptyState } from '../ui/EmptyState';
import { ProductStatusBadge } from './ProductStatusBadge';

export function ProductsTable({ data }: { data: PaginatedData<Product> }) {
  const { params, updateParams } = useTableParams();

  const searchTimeoutRef = React.useRef<NodeJS.Timeout>();
  
  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    
    searchTimeoutRef.current = setTimeout(() => {
      updateParams({ search: value });
    }, 400);
  };

  const columns: ColumnDef<Product>[] = useMemo(() => [
    {
      id: 'name',
      header: 'الاسم',
      accessorKey: 'name',
      sortable: true,
      cell: (item) => (
        <div className="flex items-center">
          <div className="h-10 w-10 flex-shrink-0 bg-surface-100 rounded-lg flex items-center justify-center overflow-hidden">
            {item.media && item.media.length > 0 ? (
              <Image src={item.media[0].url} alt={item.name} fill className="object-cover" sizes="40px" />
            ) : (
              <PackageSearch className="w-5 h-5 text-surface-400" />
            )}
          </div>
          <div className="mr-4 text-right">
            <div className="text-sm font-medium text-surface-900 dark:text-white">{item.name}</div>
            <div className="text-sm text-surface-500">{item.variants?.[0]?.sku || item.slug}</div>
          </div>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'الحالة',
      accessorKey: 'status',
      sortable: true,
      cell: (item) => <ProductStatusBadge status={item.status} />
    },
    {
      id: 'price',
      header: 'السعر الأساسي',
      sortable: false,
      cell: (item) => {
        const price = Number(item.priceSummary?.min ?? item.price ?? 0);
        return new Intl.NumberFormat('ar-DZ', { style: 'currency', currency: 'DZD' }).format(price);
      }
    },
    {
      id: 'actions',
      header: '',
      align: 'left',
      cell: (item) => (
        <button className="text-surface-400 hover:text-surface-500">
          <MoreVertical className="w-5 h-5" />
        </button>
      )
    }
  ], []);

  const empty = (
    <EmptyState 
      title="لا توجد منتجات" 
      description={params.search ? "لم يتم العثور على منتجات مطابقة لبحثك." : "ابدأ بإضافة منتجاتك الأولى للكتالوج."}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Search */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-surface-400" />
          </div>
          <input
            type="text"
            className="block w-full pr-10 pl-3 py-2 border border-surface-300 dark:border-surface-700 rounded-lg leading-5 bg-white dark:bg-surface-900 placeholder-surface-500 focus:outline-none focus:ring-2 focus:brand-500 focus:border-brand-500 sm:text-sm"
            placeholder="البحث عن منتج..."
            defaultValue={params.search}
            onChange={handleSearch}
          />
        </div>
      </div>

      {/* Data Table */}
      <DataTable
        data={data.items}
        columns={columns}
        serverPagination
        page={data.meta.page}
        totalPages={data.meta.totalPages}
        onPageChange={(page) => updateParams({ page })}
        serverSorting
        sortBy={params.sort}
        sortDesc={params.dir === 'desc'}
        onSort={(sort, sortDesc) => updateParams({ sort, dir: sortDesc ? 'desc' : 'asc' })}
        selectable
        onSelectChange={(ids) => {}}
        emptyState={empty}
      />
    </div>
  );
}
