import { apiClient } from '../api-client';
import { StorefrontPageType, StorefrontSectionType, StorefrontTheme } from '@/types/storefront';

export interface StorefrontThemeRegistryEntry {
  type: StorefrontSectionType;
  version: 1;
  allowedPages: StorefrontPageType[];
  settingKeys: string[];
  allowedBlockTypes: Array<'LINK' | 'CTA'>;
  maxBlocks: number;
}

export interface StorefrontThemeManagementResult {
  theme: StorefrontTheme;
  source: 'PERSISTED' | 'DEFAULT';
  warning: string | null;
  registry: StorefrontThemeRegistryEntry[];
}

export const storefrontThemeApi = {
  get: async (storeId: string) => {
    const response = await apiClient.get<StorefrontThemeManagementResult>(`/stores/${encodeURIComponent(storeId)}/storefront-theme`);
    return response.data;
  },
  save: async (storeId: string, theme: StorefrontTheme) => {
    const response = await apiClient.put<StorefrontThemeManagementResult>(`/stores/${encodeURIComponent(storeId)}/storefront-theme`, { theme });
    return response.data;
  },
};
