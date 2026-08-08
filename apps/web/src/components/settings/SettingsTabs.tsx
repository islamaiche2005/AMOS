'use client';

import React, { useState } from 'react';
import { GeneralSettingsForm } from './GeneralSettingsForm';
import { StoreSettingsForm } from './StoreSettingsForm';
import { OrderSettingsForm } from './OrderSettingsForm';
import { ShippingSettingsForm } from './ShippingSettingsForm';
import { NotificationSettingsForm } from './NotificationSettingsForm';
import { TenantStoreSettings } from '../../lib/api/settings';

interface Props {
  storeId: string;
  initialSettings: TenantStoreSettings;
}

export function SettingsTabs({ storeId, initialSettings }: Props) {
  const [activeTab, setActiveTab] = useState<'general' | 'store' | 'orders' | 'shipping' | 'notifications'>('general');

  const tabs = [
    { id: 'general', label: 'General' },
    { id: 'store', label: 'Store' },
    { id: 'orders', label: 'Orders' },
    { id: 'shipping', label: 'Shipping' },
    { id: 'notifications', label: 'Notifications' },
  ] as const;

  return (
    <div className="flex flex-col md:flex-row gap-6">
      <div className="w-full md:w-64 shrink-0">
        <nav className="flex flex-col space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 text-left rounded-md text-sm font-medium ${
                activeTab === tab.id
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-900 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>
      <div className="flex-1">
        {activeTab === 'general' && (
          <GeneralSettingsForm initialData={initialSettings.general} />
        )}
        {activeTab === 'store' && (
          <StoreSettingsForm storeId={storeId} initialData={initialSettings.store} />
        )}
        {activeTab === 'orders' && (
          <OrderSettingsForm storeId={storeId} initialData={initialSettings.orders} />
        )}
        {activeTab === 'shipping' && (
          <ShippingSettingsForm storeId={storeId} initialData={initialSettings.shipping} />
        )}
        {activeTab === 'notifications' && (
          <NotificationSettingsForm storeId={storeId} initialData={initialSettings.notifications} />
        )}
      </div>
    </div>
  );
}
