'use client';

import React, { useState } from 'react';
import { NotificationSettings, settingsApi } from '../../lib/api/settings';

interface Props {
  storeId: string;
  initialData: NotificationSettings;
}

export function NotificationSettingsForm({ storeId, initialData }: Props) {
  const [formData, setFormData] = useState<NotificationSettings>(initialData);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    try {
      await settingsApi.updateNotificationSettings(storeId, formData);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      alert('Failed to save notification settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h3 className="text-lg font-medium mb-4">Notification Preferences</h3>
        
        <div className="space-y-4">
          <div className="flex items-center">
            <input
              id="emailNotifications"
              type="checkbox"
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              checked={formData.emailNotifications ?? true}
              onChange={(e) => setFormData({ ...formData, emailNotifications: e.target.checked })}
            />
            <label htmlFor="emailNotifications" className="ml-2 block text-sm text-gray-900">
              Email Notifications (System alerts and daily reports)
            </label>
          </div>

          <div className="flex items-center">
            <input
              id="telegramNotifications"
              type="checkbox"
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              checked={formData.telegramNotifications || false}
              onChange={(e) => setFormData({ ...formData, telegramNotifications: e.target.checked })}
            />
            <label htmlFor="telegramNotifications" className="ml-2 block text-sm text-gray-900">
              Telegram Notifications (Instant order alerts)
            </label>
          </div>

          <div className="flex items-center">
            <input
              id="browserNotifications"
              type="checkbox"
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              checked={formData.browserNotifications ?? true}
              onChange={(e) => setFormData({ ...formData, browserNotifications: e.target.checked })}
            />
            <label htmlFor="browserNotifications" className="ml-2 block text-sm text-gray-900">
              Browser Push Notifications (In-app alerts)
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
