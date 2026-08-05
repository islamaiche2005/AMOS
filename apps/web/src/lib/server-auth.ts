import { cookies } from 'next/headers';
import axios from 'axios';
import { AuthUser, Tenant, TenantRole } from '../types';
import { apiClient } from './api-client';

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

/**
 * Creates an Axios instance pre-configured with the current user's cookies.
 * This is safe to use in Server Components as it creates a new instance per request.
 */
export async function getServerApiClient() {
  const cookieStore = cookies();
  const token = cookieStore.get('amos-access-token')?.value;
  const tenantId = cookieStore.get('amos-tenant-id')?.value;

  const client = axios.create({
    baseURL: NEXT_PUBLIC_API_URL,
    headers: {
      ...(token ? { Cookie: `amos-access-token=${token}` } : {}),
      ...(tenantId ? { 'X-Tenant-Id': tenantId } : {}),
    },
  });

  // Re-use the response unwrapping interceptor from the main client
  client.interceptors.response.use((response) => {
    if (response.data && response.data.data !== undefined && response.data.timestamp) {
      if (response.data.meta) {
        // Standardize paginated responses
        response.data = { items: response.data.data, meta: response.data.meta };
      } else {
        response.data = response.data.data;
      }
    }
    return response;
  });

  return client;
}

/**
 * Retrieves the current authenticated session on the server.
 */
export async function getServerSession(): Promise<{
  user: AuthUser | null;
  tenant: Tenant | null;
  role: TenantRole | null;
}> {
  const client = await getServerApiClient();

  try {
    const [userRes, tenantRes] = await Promise.all([
      client.get('/users/me').catch(() => null),
      client.get('/tenants/current').catch(() => null),
    ]);

    const user = userRes?.data || null;
    const tenant = tenantRes?.data || null;

    let role = null;
    if (user && tenant) {
      role = 'OWNER' as TenantRole; // Default role mapping for now
    }

    return { user, tenant, role };
  } catch (error) {
    return { user: null, tenant: null, role: null };
  }
}
