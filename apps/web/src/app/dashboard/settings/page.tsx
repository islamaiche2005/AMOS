import React, { Suspense } from 'react';
import { SettingsTabs } from '../../../components/settings/SettingsTabs';
import { settingsServerApi } from '../../../lib/api/settings-server';

// Server Component
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: { storeId?: string };
}) {
  const storeId = searchParams.storeId;
  const initialSettings = await settingsServerApi.getSettings(storeId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Settings & Configuration</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your store details, order preferences, shipping methods, and system notifications.
        </p>
      </div>

      {storeId ? (
        <SettingsTabs storeId={storeId} initialSettings={initialSettings} />
      ) : (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-yellow-700">
                Please select a store from the top navigation to configure store-specific settings. Global tenant settings are active.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <SettingsTabs storeId="" initialSettings={initialSettings} />
          </div>
        </div>
      )}
    </div>
  );
}
