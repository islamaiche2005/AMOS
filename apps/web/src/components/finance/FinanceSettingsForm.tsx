'use client';

import React, { useState } from 'react';
import { FinanceApi } from '@/lib/api/finance';

export default function FinanceSettingsForm() {
  const [packagingCost, setPackagingCost] = useState(0);
  const [confirmationCost, setConfirmationCost] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await FinanceApi.updateSettings({
        packagingCost: Number(packagingCost),
        confirmationCost: Number(confirmationCost)
      });
      alert('Settings saved successfully!');
    } catch (err: any) {
      alert('Error saving settings: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="bg-white shadow rounded-lg border border-gray-200 p-6 mb-8">
      <h2 className="text-lg font-semibold text-gray-800 mb-4">Expenses Settings</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Packaging Cost (DZD)</label>
          <input
            type="number"
            min="0"
            value={packagingCost}
            onChange={(e) => setPackagingCost(e.target.value as any)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            placeholder="0"
          />
          <p className="text-xs text-gray-500 mt-1">Applied automatically to all new delivered orders.</p>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Confirmation Cost (DZD)</label>
          <input
            type="number"
            min="0"
            value={confirmationCost}
            onChange={(e) => setConfirmationCost(e.target.value as any)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            placeholder="0"
          />
          <p className="text-xs text-gray-500 mt-1">Cost incurred per confirmed order.</p>
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}
