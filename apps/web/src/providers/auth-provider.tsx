'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { apiClient } from '../lib/api-client';
import { AuthUser, Tenant, TenantRole } from '../types';

interface AuthContextType {
  user: AuthUser | null;
  tenant: Tenant | null;
  role: TenantRole | null;
  isLoading: boolean;
  login: (email: string, pass: string, tenantId?: string) => Promise<any>;
  logout: () => Promise<void>;
  switchTenant: (tenantId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ 
  children,
  initialUser = null,
  initialTenant = null,
  initialRole = null
}: { 
  children: ReactNode,
  initialUser?: AuthUser | null,
  initialTenant?: Tenant | null,
  initialRole?: TenantRole | null
}) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [tenant, setTenant] = useState<Tenant | null>(initialTenant);
  const [role, setRole] = useState<TenantRole | null>(initialRole);
  const [isLoading, setIsLoading] = useState(false); // Instantly loaded from server

  // Fetch CSRF token silently in background if needed
  useEffect(() => {
    if (!localStorage.getItem('csrf_token')) {
      apiClient.get('/auth/csrf')
        .then(res => localStorage.setItem('csrf_token', res.data.csrfToken))
        .catch(() => undefined);
    }
  }, []);

  const login = async (email: string, password: string, tenantId?: string) => {
    if (!localStorage.getItem('csrf_token')) {
      const csrfRes = await apiClient.get('/auth/csrf');
      localStorage.setItem('csrf_token', csrfRes.data.csrfToken);
    }

    const res = await apiClient.post('/auth/login', { email, password, tenantId });
    
    if (res.data.requireTenantSelection) {
      return res.data;
    }

    setUser(res.data.user);
    setTenant(res.data.tenant);
    setRole(res.data.role);
    document.cookie = `amos-tenant-id=${res.data.tenant.id}; path=/`;
    return res.data;
  };

  const switchTenant = async (tenantId: string) => {
    await apiClient.post('/auth/switch-tenant', { tenantId });
    document.cookie = `amos-tenant-id=${tenantId}; path=/`;
    document.cookie = 'amos-store-id=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT; SameSite=Lax';
    window.location.reload();
  };

  const logout = async () => {
    await apiClient.post('/auth/logout');
    setUser(null);
    setTenant(null);
    setRole(null);
    document.cookie = 'amos-tenant-id=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT';
    document.cookie = 'amos-store-id=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT; SameSite=Lax';
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ user, tenant, role, isLoading, login, logout, switchTenant }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
