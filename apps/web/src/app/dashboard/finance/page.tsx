'use client';

import React, { useEffect, useState } from 'react';
import { FinanceApi, FinanceSummary, FinanceTransaction } from '@/lib/api/finance';
import FinanceDashboard from '@/components/finance/FinanceDashboard';
import FinanceSettingsForm from '@/components/finance/FinanceSettingsForm';
import FinanceTransactionsTable from '@/components/finance/FinanceTransactionsTable';
import { ErrorState } from '@/components/ui/ErrorState';

export default function FinancePage() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchFinanceData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [summaryData, txData] = await Promise.all([
        FinanceApi.getSummary(),
        FinanceApi.getTransactions({ skip: 0, take: 50 })
      ]);
      setSummary(summaryData);
      setTransactions(txData.items);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to fetch finance data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFinanceData();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Finance</h1>
          <p className="text-gray-500 mt-2">Track real business profit and expenses</p>
        </div>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorState 
            title="Error" 
            message={error} 
            onRetry={fetchFinanceData} 
          />
        </div>
      )}

      <FinanceDashboard summary={summary} />
      <FinanceSettingsForm />
      <FinanceTransactionsTable 
        transactions={transactions} 
        isLoading={isLoading} 
        onRefresh={fetchFinanceData}
      />
    </div>
  );
}
