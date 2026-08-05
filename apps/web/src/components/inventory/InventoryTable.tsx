import React from 'react';
import { DataTable, ColumnDef } from '../ui/DataTable';
import { InventoryItem } from '../../lib/api/inventory';
import { PencilLine, History } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface InventoryTableProps {
  data: InventoryItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  onPageChange: (page: number) => void;
}

// Temporary Badge component inline if UI badge doesn't exist
const StatusBadge = ({ available, minStockLevel }: { available: number; minStockLevel: number }) => {
  if (available <= 0) {
    return <span className="px-2 py-1 bg-red-100 text-red-800 text-xs rounded-full">Out of Stock</span>;
  }
  if (available <= minStockLevel) {
    return <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded-full">Low Stock</span>;
  }
  return <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">In Stock</span>;
};

export const InventoryTable: React.FC<InventoryTableProps> = ({ data, meta, onPageChange }) => {
  const router = useRouter();

  const columns: ColumnDef<InventoryItem>[] = [
    {
      id: 'productName',
      header: 'Product',
      accessorKey: 'productName',
    },
    {
      id: 'sku',
      header: 'SKU',
      accessorKey: 'sku',
    },
    {
      id: 'onHand',
      header: 'On Hand',
      accessorKey: 'onHand',
      cell: (item) => <div className="font-semibold">{item.onHand}</div>
    },
    {
      id: 'reserved',
      header: 'Reserved',
      accessorKey: 'reserved',
      cell: (item) => <div className="text-gray-500">{item.reserved}</div>
    },
    {
      id: 'available',
      header: 'Available',
      accessorKey: 'available',
      cell: (item) => <div className="font-bold text-gray-900">{item.available}</div>
    },
    {
      id: 'minStockLevel',
      header: 'Minimum',
      accessorKey: 'minStockLevel',
      cell: (item) => <div className="text-gray-500">{item.minStockLevel}</div>
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: (item) => <StatusBadge available={item.available} minStockLevel={item.minStockLevel} />
    },
    {
      id: 'actions',
      header: 'Actions',
      accessorKey: 'id',
      cell: (item) => (
        <div className="flex space-x-2">
          <Link
            href={`/dashboard/inventory/${item.id}`}
            className="p-1 text-gray-500 hover:text-indigo-600 transition-colors"
            title="View Details"
          >
            <History className="w-4 h-4" />
          </Link>
          <button
            onClick={() => router.push(`/dashboard/inventory/${item.id}?adjust=true`)}
            className="p-1 text-gray-500 hover:text-blue-600 transition-colors"
            title="Adjust Stock"
          >
            <PencilLine className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={data}
      serverPagination={true}
      page={meta.page}
      totalPages={meta.totalPages}
      onPageChange={onPageChange}
    />
  );
};
