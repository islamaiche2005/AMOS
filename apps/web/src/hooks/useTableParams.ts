import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { buildTableParams, TableParams } from '@/lib/utils/search-params';
import { QUERY_PARAMS } from '@/lib/constants/query-params';

export function useTableParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const getCurrentParams = useCallback((): TableParams => {
    return {
      page: parseInt(searchParams.get(QUERY_PARAMS.PAGE) || '1', 10),
      limit: parseInt(searchParams.get(QUERY_PARAMS.LIMIT) || '10', 10),
      sort: searchParams.get(QUERY_PARAMS.SORT) || 'createdAt',
      dir: (searchParams.get(QUERY_PARAMS.DIR) || 'desc') as 'asc' | 'desc',
      search: searchParams.get(QUERY_PARAMS.SEARCH) || '',
    };
  }, [searchParams]);

  const updateParams = useCallback((newParams: Partial<TableParams>) => {
    const current = getCurrentParams();
    const merged = { ...current, ...newParams };
    
    // Reset to page 1 if search query changes
    if (newParams.search !== undefined && newParams.search !== current.search) {
      merged.page = 1;
    }

    const params = buildTableParams(merged);
    const query = params.toString();
    
    router.push(`${pathname}${query ? `?${query}` : ''}`, { scroll: false });
  }, [getCurrentParams, pathname, router]);

  return {
    params: getCurrentParams(),
    updateParams,
  };
}
