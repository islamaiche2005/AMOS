'use client';

import React, { useState } from 'react';
import { ShippingSettings, settingsApi } from '../../lib/api/settings';

interface Props {
  storeId: string;
  initialData: ShippingSettings;
}

export function ShippingSettingsForm({ storeId, initialData }: Props) {
  const [formData, setFormData] = useState<ShippingSettings>(initialData);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    try {
      await settingsApi.updateShippingSettings(storeId, formData);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      alert('Failed to save shipping settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h3 className="text-lg font-medium mb-4">Shipping & Delivery Defaults</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Default Shipping Company</label>
            <input
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              value={formData.defaultShippingCompany || ''}
              placeholder="e.g. Yalidine"
              onChange={(e) => setFormData({ ...formData, defaultShippingCompany: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Default Shipping Method</label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              value={formData.defaultShippingMethod || 'HOME'}
              onChange={(e) => setFormData({ ...formData, defaultShippingMethod: e.target.value })}
            >
              <option value="HOME">Home Delivery (A Domicile)</option>
              <option value="DESK">Desk Delivery (Stop Desk)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Default Packaging Cost (DZD)</label>
            <input
              type="number"
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              value={formData.defaultPackagingCost || 0}
              onChange={(e) => setFormData({ ...formData, defaultPackagingCost: Number(e.target.value) })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Default Confirmation Cost (DZD)</label>
            <input
              type="number"
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              value={formData.defaultConfirmationCost || 0}
              onChange={(e) => setFormData({ ...formData, defaultConfirmationCost: Number(e.target.value) })}
            />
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
