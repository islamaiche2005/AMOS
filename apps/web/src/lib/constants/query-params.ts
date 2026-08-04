export const QUERY_PARAMS = {
  PAGE: 'page',
  LIMIT: 'limit',
  SORT: 'sort',
  DIR: 'dir',
  SEARCH: 'q',
} as const;

export type QueryParamKey = typeof QUERY_PARAMS[keyof typeof QUERY_PARAMS];
