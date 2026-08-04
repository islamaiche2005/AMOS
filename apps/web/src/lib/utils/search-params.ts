import { QUERY_PARAMS } from '../constants/query-params';

export interface TableParams {
  page: number;
  limit: number;
  sort: string;
  dir: 'asc' | 'desc';
  search: string;
}

export function parseTableParams(
  searchParams: Record<string, string | string[] | undefined>,
  defaultSort = 'createdAt'
): TableParams {
  const pageParam = searchParams[QUERY_PARAMS.PAGE];
  const limitParam = searchParams[QUERY_PARAMS.LIMIT];
  const sortParam = searchParams[QUERY_PARAMS.SORT];
  const dirParam = searchParams[QUERY_PARAMS.DIR];
  const searchParam = searchParams[QUERY_PARAMS.SEARCH];

  return {
    page: typeof pageParam === 'string' ? Math.max(1, parseInt(pageParam, 10) || 1) : 1,
    limit: typeof limitParam === 'string' ? Math.max(1, parseInt(limitParam, 10) || 10) : 10,
    sort: typeof sortParam === 'string' ? sortParam : defaultSort,
    dir: typeof dirParam === 'string' && dirParam.toLowerCase() === 'asc' ? 'asc' : 'desc',
    search: typeof searchParam === 'string' ? searchParam : '',
  };
}

export function buildTableParams(params: Partial<TableParams>): URLSearchParams {
  const searchParams = new URLSearchParams();
  
  if (params.page && params.page > 1) searchParams.set(QUERY_PARAMS.PAGE, params.page.toString());
  if (params.limit && params.limit !== 10) searchParams.set(QUERY_PARAMS.LIMIT, params.limit.toString());
  if (params.sort) searchParams.set(QUERY_PARAMS.SORT, params.sort);
  if (params.dir && params.dir !== 'desc') searchParams.set(QUERY_PARAMS.DIR, params.dir);
  if (params.search) searchParams.set(QUERY_PARAMS.SEARCH, params.search);
  
  return searchParams;
}
