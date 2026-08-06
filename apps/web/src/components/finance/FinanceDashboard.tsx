'use client';

import React from 'react';
import { FinanceSummary } from '@/lib/api/finance';

export default function FinanceDashboard({ summary }: { summary: FinanceSummary | null }) {
  if (!summary) return <div>Loading...</div>;

  const totalExpenses = Object.values(summary.expenses).reduce((a, b) => a + b, 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
        <h3 className="text-sm font-medium text-gray-500 mb-2">Total Revenue</h3>
        <div className="text-2xl font-bold text-green-600">
          {summary.revenue.toLocaleString()} DZD
        </div>
      </div>
      
      <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
        <h3 className="text-sm font-medium text-gray-500 mb-2">Total Expenses</h3>
        <div className="text-2xl font-bold text-red-600">
          {totalExpenses.toLocaleString()} DZD
        </div>
        <p className="text-xs text-gray-500 mt-1">
          Products: {summary.expenses.productCost} | Ship: {summary.expenses.shippingCost} | Pkg: {summary.expenses.packagingCost} | Conf: {summary.expenses.confirmationCost} | Ads: {summary.expenses.advertisingCost}
        </p>
      </div>

      <div className="bg-white shadow rounded-lg p-6 border border-gray-200">
        <h3 className="text-sm font-medium text-gray-500 mb-2">Net Profit</h3>
        <div className={`text-2xl font-bold ${summary.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          {summary.netProfit.toLocaleString()} DZD
        </div>
      </div>
    </div>
  );
}
