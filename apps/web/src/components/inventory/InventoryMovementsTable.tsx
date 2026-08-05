import React from 'react';
import { DataTable, ColumnDef } from '../ui/DataTable';
import { InventoryMovement } from '../../lib/api/inventory';

interface InventoryMovementsTableProps {
  data: InventoryMovement[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  onPageChange: (page: number) => void;
}

export const InventoryMovementsTable: React.FC<InventoryMovementsTableProps> = ({ data, meta, onPageChange }) => {
  const columns: ColumnDef<InventoryMovement>[] = [
    {
      id: 'timestamp',
      header: 'Date',
      accessorKey: 'timestamp',
      cell: (item) => new Date(item.timestamp).toLocaleString()
    },
    {
      id: 'type',
      header: 'Type',
      accessorKey: 'type',
      cell: (item) => (
        <span className="px-2 py-1 bg-gray-100 text-gray-800 text-xs rounded-full capitalize">
          {item.type.toLowerCase()}
        </span>
      )
    },
    {
      id: 'quantity',
      header: 'Quantity',
      accessorKey: 'quantity',
      cell: (item) => (
        <span className={item.quantity > 0 ? 'text-green-600 font-bold' : 'text-red-600 font-bold'}>
          {item.quantity > 0 ? '+' : ''}{item.quantity}
        </span>
      )
    },
    {
      id: 'reason',
      header: 'Reason',
      accessorKey: 'reason',
      cell: (item) => <div className="text-sm text-gray-600 truncate max-w-[200px]">{item.reason || '-'}</div>
    },
    {
      id: 'actorId',
      header: 'User',
      accessorKey: 'actorId',
      cell: (item) => <div className="text-sm">{item.actorName || item.actorId || 'System'}</div>
    }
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
