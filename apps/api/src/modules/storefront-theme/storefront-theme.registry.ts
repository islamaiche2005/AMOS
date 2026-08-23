import { StorefrontPageType, StorefrontSectionType } from './storefront-theme.types';

export interface StorefrontSectionDefinition {
  type: StorefrontSectionType;
  version: 1;
  allowedPages: readonly StorefrontPageType[];
  settingKeys: readonly string[];
  allowedBlockTypes: readonly ('LINK' | 'CTA')[];
  maxBlocks: number;
}

const ALL_PAGES = ['HOME', 'PRODUCT', 'CATALOG', 'CART', 'CHECKOUT', 'SUCCESS'] as const;

export const STOREFRONT_SECTION_REGISTRY: Record<StorefrontSectionType, StorefrontSectionDefinition> = {
  HEADER: {
    type: 'HEADER', version: 1, allowedPages: ALL_PAGES,
    settingKeys: ['announcement', 'showLogo', 'showStoreName'],
    allowedBlockTypes: ['LINK'], maxBlocks: 6,
  },
  HERO: {
    type: 'HERO', version: 1, allowedPages: ['HOME', 'CATALOG'],
    settingKeys: ['eyebrow', 'heading', 'text', 'imageUrl', 'alignment'],
    allowedBlockTypes: ['CTA'], maxBlocks: 2,
  },
  PRODUCT_GRID: {
    type: 'PRODUCT_GRID', version: 1, allowedPages: ['HOME', 'CATALOG'],
    settingKeys: ['title', 'eyebrow', 'limit', 'showSearch', 'showCategories'],
    allowedBlockTypes: [], maxBlocks: 0,
  },
  TEXT: {
    type: 'TEXT', version: 1, allowedPages: ALL_PAGES,
    settingKeys: ['eyebrow', 'heading', 'body', 'alignment'],
    allowedBlockTypes: [], maxBlocks: 0,
  },
  BANNER: {
    type: 'BANNER', version: 1, allowedPages: ['HOME', 'PRODUCT', 'CATALOG', 'SUCCESS'],
    settingKeys: ['heading', 'text', 'imageUrl', 'tone'],
    allowedBlockTypes: ['CTA'], maxBlocks: 1,
  },
  FOOTER: {
    type: 'FOOTER', version: 1, allowedPages: ALL_PAGES,
    settingKeys: ['showDescription', 'legalText'],
    allowedBlockTypes: ['LINK'], maxBlocks: 8,
  },
};

export function storefrontSectionRegistryProjection() {
  return Object.values(STOREFRONT_SECTION_REGISTRY).map((definition) => ({
    ...definition,
    allowedPages: [...definition.allowedPages],
    settingKeys: [...definition.settingKeys],
    allowedBlockTypes: [...definition.allowedBlockTypes],
  }));
}
