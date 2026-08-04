import axios from 'axios';

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export const apiClient = axios.create({
  baseURL: NEXT_PUBLIC_API_URL,
  withCredentials: true, // IMPORTANT: send HttpOnly cookies
});

// Interceptor to attach CSRF and Tenant IDs
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const csrfToken = localStorage.getItem('csrf_token');
    if (csrfToken && !['get', 'head', 'options'].includes(config.method?.toLowerCase() || '')) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }

    // Single source of truth: read tenant from cookie so server & client match
    const match = document.cookie.match(new RegExp('(^| )amos-tenant-id=([^;]+)'));
    if (match) {
      config.headers['X-Tenant-Id'] = match[2];
    }
  }
  return config;
});

// Interceptor to handle 401s (token refresh)
apiClient.interceptors.response.use(
  (response) => {
    // The NestJS backend uses a TransformInterceptor that wraps all JSON responses in { data: T, timestamp: string }.
    // We unwrap it here so frontend code (e.g., res.data.user) works transparently.
    if (response.data && response.data.data !== undefined && response.data.timestamp) {
      if (response.data.meta) {
        // Standardize paginated responses
        response.data = { items: response.data.data, meta: response.data.meta };
      } else {
        response.data = response.data.data;
      }
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry && originalRequest.url !== '/auth/login' && originalRequest.url !== '/auth/refresh') {
      originalRequest._retry = true;
      try {
        // CSRF must also be sent for refresh if we configured it, but it's POST /auth/refresh
        await apiClient.post('/auth/refresh');
        return apiClient(originalRequest);
      } catch (e) {
        // If refresh fails, redirect to login (unless already there)
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
        return Promise.reject(e);
      }
    }
    return Promise.reject(error);
  }
);
