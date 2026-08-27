'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import axios from 'axios';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { StoreCreationDialog, StoreCreationInput } from './StoreCreationDialog';

export interface DashboardStore {
  id: string;
  tenantId: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive: boolean;
}

interface StoreContextValue {
  stores: DashboardStore[];
  selectedStore: DashboardStore | null;
  selectedStoreId: string | null;
  isLoading: boolean;
  isPermissionDenied: boolean;
  isCreatingStore: boolean;
  error: string | null;
  selectStore: (storeId: string | null) => void;
  retry: () => void;
  openCreateStore: () => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function clearStoreCookie() {
  document.cookie = 'amos-store-id=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT; SameSite=Lax';
}

function sortStores(stores: DashboardStore[]) {
  return [...stores].sort((left, right) => (
    left.name.localeCompare(right.name, 'ar') || left.id.localeCompare(right.id)
  ));
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { tenant } = useAuth();
  const [stores, setStores] = useState<DashboardStore[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPermissionDenied, setIsPermissionDenied] = useState(false);
  const [isCreatingStore, setIsCreatingStore] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const storageKey = tenant?.id ? `amos:selected-store:${tenant.id}` : null;

  const persistSelection = useCallback((storeId: string | null) => {
    if (!storageKey || !storeId) {
      if (storageKey) localStorage.removeItem(storageKey);
      setSelectedStoreId(null);
      clearStoreCookie();
      window.dispatchEvent(new CustomEvent('amos:store-changed', { detail: { storeId: null } }));
      return;
    }

    localStorage.setItem(storageKey, storeId);
    document.cookie = `amos-store-id=${encodeURIComponent(storeId)}; path=/; SameSite=Lax`;
    setSelectedStoreId(storeId);
    window.dispatchEvent(new CustomEvent('amos:store-changed', { detail: { storeId } }));
  }, [storageKey]);

  const applyAccessibleStores = useCallback((incoming: DashboardStore[]) => {
    const accessibleStores = sortStores(incoming.filter((store) => (
      store.tenantId === tenant?.id && store.isActive
    )));
    setStores(accessibleStores);

    const rememberedId = storageKey ? localStorage.getItem(storageKey) : null;
    if (rememberedId && accessibleStores.some((store) => store.id === rememberedId)) {
      persistSelection(rememberedId);
      return;
    }

    if (storageKey) localStorage.removeItem(storageKey);

    // This is an explicit single-choice UX convenience. Every backend request
    // still carries the selected store ID and StoreAccessGuard remains authoritative.
    if (accessibleStores.length === 1) {
      persistSelection(accessibleStores[0].id);
      return;
    }

    persistSelection(null);
  }, [persistSelection, storageKey, tenant?.id]);

  const loadStores = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setIsLoading(true);
    setError(null);
    setIsPermissionDenied(false);

    if (!tenant?.id) {
      setStores([]);
      persistSelection(null);
      setIsLoading(false);
      return;
    }

    try {
      const response = await apiClient.get('/stores', { params: { limit: 100, offset: 0 } });
      if (currentRequest !== requestId.current) return;
      applyAccessibleStores(Array.isArray(response.data?.items) ? response.data.items : []);
    } catch (requestError: unknown) {
      if (currentRequest !== requestId.current) return;
      setStores([]);
      persistSelection(null);
      if (axios.isAxiosError(requestError) && requestError.response?.status === 403) {
        setIsPermissionDenied(true);
        setError('ليست لديك صلاحية لعرض المتاجر المتاحة.');
      } else {
        setError('تعذر تحميل المتاجر. تحقق من الاتصال ثم أعد المحاولة.');
      }
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  }, [applyAccessibleStores, persistSelection, tenant?.id]);

  useEffect(() => {
    setStores([]);
    persistSelection(null);
    void loadStores();
    return () => { requestId.current += 1; };
  }, [loadStores, persistSelection, tenant?.id]);

  useEffect(() => {
    const refreshVisibleWorkspace = () => {
      if (document.visibilityState === 'visible') void loadStores();
    };
    window.addEventListener('focus', refreshVisibleWorkspace);
    document.addEventListener('visibilitychange', refreshVisibleWorkspace);
    return () => {
      window.removeEventListener('focus', refreshVisibleWorkspace);
      document.removeEventListener('visibilitychange', refreshVisibleWorkspace);
    };
  }, [loadStores]);

  const selectStore = useCallback((storeId: string | null) => {
    if (!storeId) {
      persistSelection(null);
      return;
    }
    if (!stores.some((store) => store.id === storeId)) return;
    persistSelection(storeId);
  }, [persistSelection, stores]);

  const createStore = useCallback(async (input: StoreCreationInput) => {
    if (isCreatingStore) return;
    setIsCreatingStore(true);
    try {
      const response = await apiClient.post<DashboardStore>('/stores', input);
      const createdStore = response.data;
      setStores((current) => sortStores([
        ...current.filter((store) => store.id !== createdStore.id),
        createdStore,
      ]));
      persistSelection(createdStore.id);
      setIsCreateDialogOpen(false);
      void loadStores();
    } finally {
      setIsCreatingStore(false);
    }
  }, [isCreatingStore, loadStores, persistSelection]);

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
    isCreatingStore,
    error,
    selectStore,
    retry: () => { void loadStores(); },
    openCreateStore: () => setIsCreateDialogOpen(true),
  }), [error, isCreatingStore, isLoading, isPermissionDenied, loadStores, selectStore, selectedStore, selectedStoreId, stores]);

  return (
    <StoreContext.Provider value={value}>
      {children}
      <StoreCreationDialog
        open={isCreateDialogOpen}
        isSubmitting={isCreatingStore}
        onClose={() => { if (!isCreatingStore) setIsCreateDialogOpen(false); }}
        onCreate={createStore}
      />
    </StoreContext.Provider>
  );
}

export function useStoreContext() {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStoreContext must be used within StoreProvider');
  return context;
}
