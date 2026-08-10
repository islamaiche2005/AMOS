import React, { useState } from 'react';
import { X, Lock, Key, Link2 } from 'lucide-react';
import { ConnectorMetadata, integrationsApi } from '@/lib/api/integrations';
import { DESIGN_SYSTEM } from '@/lib/design-system';
import { useAuth } from '@/providers/auth-provider';

interface ConfigureConnectorModalProps {
  connector: ConnectorMetadata;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function ConfigureConnectorModal({ connector, isOpen, onClose, onSuccess }: ConfigureConnectorModalProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states based on authType
  const [accountId, setAccountId] = useState('');
  const [accessToken, setAccessToken] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Add CSRF token wrapper for Axios if needed, though apiClient usually handles it.
      const payload = {
        accountId,
        accessToken,
      };

      await integrationsApi.authenticate(connector.id, payload);
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to authenticate connector');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-md p-4">
        <div className="relative bg-white rounded-xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-gray-100 bg-gray-50/50">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <Link2 className="w-5 h-5 mr-2 text-blue-600" />
              Configure {connector.name}
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 bg-transparent hover:bg-gray-200 hover:text-gray-900 rounded-lg text-sm p-1.5 ml-auto inline-flex items-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6">
            {error && (
              <div className="p-3 mb-4 text-sm text-red-700 bg-red-50 rounded-lg border border-red-100 flex items-start">
                <Lock className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-900">
                  Account ID
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-gray-400">
                    <Key className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full pl-10 p-2.5"
                    placeholder="e.g. act_123456789"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block mb-2 text-sm font-medium text-gray-900">
                  Access Token (Secret)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-gray-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full pl-10 p-2.5"
                    placeholder="Enter integration secret token..."
                    required
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  Tokens are securely encrypted in the database before storage.
                </p>
              </div>

              <div className="flex items-center justify-end pt-4 space-x-2 border-t border-gray-100 mt-6">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:ring-4 focus:ring-gray-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:ring-4 focus:ring-blue-300 disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Authenticating...' : 'Connect Plugin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
