'use client';

import React, { useState } from 'react';
import { OrderSettings, settingsApi } from '../../lib/api/settings';

interface Props {
  storeId: string;
  initialData: OrderSettings;
}

export function OrderSettingsForm({ storeId, initialData }: Props) {
  const [formData, setFormData] = useState<OrderSettings>(initialData);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    try {
      await settingsApi.updateOrderSettings(storeId, formData);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      alert('Failed to save order settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h3 className="text-lg font-medium mb-4">Order Configuration</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Default Order Status</label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              value={formData.defaultOrderStatus || 'PENDING'}
              onChange={(e) => setFormData({ ...formData, defaultOrderStatus: e.target.value })}
            >
              <option value="PENDING">Pending</option>
              <option value="DRAFT">Draft</option>
              <option value="CONFIRMED">Confirmed</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Order Number Prefix</label>
            <input
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              value={formData.orderNumberPrefix || ''}
              placeholder="ORD-"
              onChange={(e) => setFormData({ ...formData, orderNumberPrefix: e.target.value })}
            />
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex items-center">
            <input
              id="autoConfirmation"
              type="checkbox"
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              checked={formData.autoConfirmation || false}
              onChange={(e) => setFormData({ ...formData, autoConfirmation: e.target.checked })}
            />
            <label htmlFor="autoConfirmation" className="ml-2 block text-sm text-gray-900">
              Auto Confirm Orders (Skip Pending state for paid orders)
            </label>
          </div>

          <div className="flex items-center">
            <input
              id="autoReservation"
              type="checkbox"
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              checked={formData.autoReservation ?? true}
              onChange={(e) => setFormData({ ...formData, autoReservation: e.target.checked })}
            />
            <label htmlFor="autoReservation" className="ml-2 block text-sm text-gray-900">
              Auto Reserve Inventory on Order Creation
            </label>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end space-x-4">
          {success && <span className="text-green-600 text-sm">Settings saved successfully!</span>}
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </form>
  );
}
