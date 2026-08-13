'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';

export interface DashboardStore {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  isActive: boolean;
}

interface StoreContextValue {
  stores: DashboardStore[];
  selectedStore: DashboardStore | null;
  selectedStoreId: string | null;
  isLoading: boolean;
  isPermissionDenied: boolean;
  error: string | null;
  selectStore: (storeId: string | null) => void;
  retry: () => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function clearStoreCookie() {
  document.cookie = 'amos-store-id=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT; SameSite=Lax';
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { tenant } = useAuth();
  const [stores, setStores] = useState<DashboardStore[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPermissionDenied, setIsPermissionDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const storageKey = tenant?.id ? `amos:selected-store:${tenant.id}` : null;

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    setIsPermissionDenied(false);
    setStores([]);
    setSelectedStoreId(null);

    if (!tenant?.id) {
      setIsLoading(false);
      clearStoreCookie();
      return () => { active = false; };
    }

    apiClient.get('/stores', { params: { limit: 100, offset: 0 } })
      .then((response) => {
        if (!active) return;
        const accessibleStores = Array.isArray(response.data?.items)
          ? response.data.items.filter((store: DashboardStore) => store.tenantId === tenant.id && store.isActive)
          : [];
        setStores(accessibleStores);

        const persistedId = storageKey ? localStorage.getItem(storageKey) : null;
        if (persistedId && accessibleStores.some((store: DashboardStore) => store.id === persistedId)) {
          setSelectedStoreId(persistedId);
          document.cookie = `amos-store-id=${encodeURIComponent(persistedId)}; path=/; SameSite=Lax`;
        } else {
          if (storageKey) localStorage.removeItem(storageKey);
          clearStoreCookie();
        }
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        if (axios.isAxiosError(requestError) && requestError.response?.status === 403) {
          setIsPermissionDenied(true);
          setError('ليست لديك صلاحية لعرض المتاجر المتاحة.');
        } else {
          setError('تعذر تحميل المتاجر. تحقق من الاتصال ثم أعد المحاولة.');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => { active = false; };
  }, [refreshKey, storageKey, tenant?.id]);

  const selectStore = useCallback((storeId: string | null) => {
    if (!storageKey || !storeId) {
      if (storageKey) localStorage.removeItem(storageKey);
      setSelectedStoreId(null);
      clearStoreCookie();
      return;
    }

    if (!stores.some((store) => store.id === storeId)) return;
    localStorage.setItem(storageKey, storeId);
    document.cookie = `amos-store-id=${encodeURIComponent(storeId)}; path=/; SameSite=Lax`;
    setSelectedStoreId(storeId);
  }, [storageKey, stores]);

  const selectedStore = useMemo(
    () => stores.find((store) => store.id === selectedStoreId) ?? null,
    [selectedStoreId, stores],
  );

  const value = useMemo<StoreContextValue>(() => ({
    stores,
    selectedStore,
    selectedStoreId,
    isLoading,
    isPermissionDenied,
    error,
    selectStore,
    retry: () => setRefreshKey((current) => current + 1),
  }), [error, isLoading, isPermissionDenied, selectStore, selectedStore, selectedStoreId, stores]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStoreContext() {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStoreContext must be used within StoreProvider');
  return context;
}
