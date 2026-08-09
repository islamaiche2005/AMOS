'use client';

import React, { useState } from 'react';
import { CommunicationTemplate, DelayedOrder, communicationApi } from '../../lib/api/communication';

interface DelayedOrdersTableProps {
  initialOrders: DelayedOrder[];
  templates: CommunicationTemplate[];
}

export function DelayedOrdersTable({ initialOrders, templates }: DelayedOrdersTableProps) {
  const [orders, setOrders] = useState(initialOrders);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(templates[0]?.id || '');
  const [isLoading, setIsLoading] = useState(false);

  const handleNotify = async (order: DelayedOrder) => {
    if (!selectedTemplateId) {
      alert('Please select a template first');
      return;
    }

    setIsLoading(true);
    try {
      const preview = await communicationApi.previewMessage(order.id, selectedTemplateId);
      
      // Open WhatsApp in new tab
      window.open(preview.whatsappUrl, '_blank');

      // Mark as notified
      await communicationApi.markNotified(order.id, selectedTemplateId);
      
      // Refresh list
      const fresh = await communicationApi.getDelayedOrders();
      setOrders(fresh.items);
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || err.message || 'Failed to process notification');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const fresh = await communicationApi.getDelayedOrders();
      setOrders(fresh.items);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mt-6">
      <div className="flex flex-row justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-medium">Delayed Orders</h3>
          <p className="text-sm text-gray-500">Orders that have exceeded the configured shipping SLA.</p>
        </div>
        <div className="flex items-center space-x-4">
          <select 
            className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
            value={selectedTemplateId} 
            onChange={(e) => setSelectedTemplateId(e.target.value)}
          >
            <option value="" disabled>Select Template...</option>
            {templates.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <button 
            onClick={handleRefresh}
            disabled={isLoading}
            className="px-3 py-2 bg-gray-100 border border-gray-300 rounded-md text-sm hover:bg-gray-200"
          >
            Refresh
          </button>
        </div>
      </div>
      
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order #</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Delay</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Contact</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {orders.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-4 text-center text-sm text-gray-500">
                  No delayed orders found.
                </td>
              </tr>
            )}
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{order.orderNumber}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {order.customer ? `${order.customer.firstName} ${order.customer.lastName || ''}` : 'Unknown'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{order.status}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 font-semibold">{order.delayHours}h</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {order.lastNotification ? new Date(order.lastNotification).toLocaleDateString() : 'Never'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button 
                    onClick={() => handleNotify(order)}
                    disabled={isLoading}
                    className="inline-flex items-center px-3 py-1.5 border border-green-500 text-green-700 bg-green-50 hover:bg-green-100 rounded-md text-sm font-medium disabled:opacity-50"
                  >
                    WhatsApp
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
