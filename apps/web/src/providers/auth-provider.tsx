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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [role, setRole] = useState<TenantRole | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadSession() {
      try {
        // Pre-fetch CSRF token for future requests
        const csrfRes = await apiClient.get('/auth/csrf');
        localStorage.setItem('csrf_token', csrfRes.data.csrfToken);

        const res = await apiClient.get('/users/me');
        const userProfile = res.data;
        setUser({
          id: userProfile.id,
          email: userProfile.email,
          firstName: userProfile.firstName,
          lastName: userProfile.lastName,
          membershipId: '', // Ideally returned by me endpoint if we adjust it
          role: TenantRole.OWNER,
          isSuperAdmin: userProfile.isSuperAdmin,
        });

        // We could also fetch current tenant info
        const tenantRes = await apiClient.get('/tenants/current');
        setTenant(tenantRes.data);
      } catch (err) {
        console.error('Session load failed:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadSession();
  }, []);

  const login = async (email: string, password: string, tenantId?: string) => {
    // Ensure CSRF exists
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
    localStorage.setItem('current_tenant_id', res.data.tenant.id);
    return res.data;
  };

  const switchTenant = async (tenantId: string) => {
    await apiClient.post('/auth/switch-tenant', { tenantId });
    localStorage.setItem('current_tenant_id', tenantId);
    window.location.reload();
  };

  const logout = async () => {
    await apiClient.post('/auth/logout');
    setUser(null);
    setTenant(null);
    setRole(null);
    localStorage.removeItem('current_tenant_id');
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
