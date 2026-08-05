import { cache } from 'react';
import { getServerApiClient } from './server-auth';

export interface PaginatedData<T> {
  items: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/**
 * Generic Server API fetcher using the unified getServerApiClient.
 * Wrapped in React cache() to deduplicate requests during a single Server Component render pass.
 */
export const fetchServerData = cache(async <T>(
  endpoint: string,
  params?: Record<string, string | number | boolean | undefined>
): Promise<T> => {
  const client = await getServerApiClient();
  const response = await client.get<T>(endpoint, { params });
  return response.data;
});
