'use client';

import React from 'react';
import { FinanceTransaction } from '@/lib/api/finance';
import { DataTable } from '@/components/ui/DataTable';

interface Props {
  transactions: FinanceTransaction[];
  isLoading: boolean;
  onRefresh: () => void;
}

export default function FinanceTransactionsTable({ transactions, isLoading, onRefresh }: Props) {
  const columns = [
    {
      id: 'date',
      header: 'Date',
      accessor: (row: FinanceTransaction) => new Date(row.date).toLocaleDateString(),
    },
    {
      id: 'order',
      header: 'Order',
      accessor: (row: FinanceTransaction) => row.orderNumber,
    },
    {
      id: 'customer',
      header: 'Customer',
      accessor: (row: FinanceTransaction) => row.customer ? `${row.customer.firstName} ${row.customer.lastName}` : '-',
    },
    {
      id: 'type',
      header: 'Type',
      accessor: (row: FinanceTransaction) => (
        <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800 font-medium">
          {row.type}
        </span>
      ),
    },
    {
      id: 'amount',
      header: 'Amount',
      accessor: (row: FinanceTransaction) => (
        <span className={row.amount >= 0 ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>
          {row.amount > 0 ? '+' : ''}{row.amount} DZD
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessor: (row: FinanceTransaction) => (
        <span className={`px-2 py-1 text-xs rounded-full font-medium ${
          row.status === 'COMPLETED' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
        }`}>
          {row.status}
        </span>
      ),
    }
  ];

  return (
    <div className="bg-white shadow rounded-lg border border-gray-200">
      <div className="p-4 border-b border-gray-200 flex justify-between items-center">
        <h2 className="text-lg font-semibold text-gray-800">Transactions Log</h2>
        <button
          onClick={onRefresh}
          className="text-sm px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-md text-gray-700 transition"
        >
          Refresh
        </button>
      </div>
      <DataTable
        columns={columns}
        data={transactions}
        isLoading={isLoading}
      />
    </div>
  );
}
