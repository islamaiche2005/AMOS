export const STOREFRONT_THEME_SCHEMA_VERSION = 1 as const;

export const STOREFRONT_PAGE_TYPES = [
  'HOME',
  'PRODUCT',
  'CATALOG',
  'CART',
  'CHECKOUT',
  'SUCCESS',
] as const;

export type StorefrontPageType = typeof STOREFRONT_PAGE_TYPES[number];

export const STOREFRONT_SECTION_TYPES = [
  'HEADER',
  'HERO',
  'PRODUCT_GRID',
  'TEXT',
  'BANNER',
  'FOOTER',
] as const;

export type StorefrontSectionType = typeof STOREFRONT_SECTION_TYPES[number];
export type StorefrontThemeFont = 'SYSTEM_ARABIC' | 'SYSTEM_SANS' | 'SERIF_DISPLAY';
export type StorefrontThemeSize = 'COMPACT' | 'COMFORTABLE' | 'SPACIOUS';
export type StorefrontThemeRadius = 'NONE' | 'SMALL' | 'MEDIUM';
export type StorefrontThemeWidth = 'STANDARD' | 'WIDE';

export interface StorefrontThemeTokens {
  brand: {
    primary: string;
    accent: string;
    surface: string;
    text: string;
  };
  font: StorefrontThemeFont;
  baseSize: StorefrontThemeSize;
  radius: StorefrontThemeRadius;
  contentWidth: StorefrontThemeWidth;
  sectionSpacing: StorefrontThemeSize;
}

export interface StorefrontThemeBlock {
  id: string;
  type: 'LINK' | 'CTA';
  version: 1;
  settings: {
    label: string;
    href: string;
    variant?: 'PRIMARY' | 'SECONDARY';
  };
}

export interface StorefrontThemeSection {
  id: string;
  type: StorefrontSectionType;
  version: 1;
  enabled: boolean;
  settings: Record<string, string | number | boolean | null>;
  blocks: StorefrontThemeBlock[];
}

export interface StorefrontThemeTemplate {
  sections: StorefrontThemeSection[];
}

export interface StorefrontThemeV1 {
  themeSchemaVersion: typeof STOREFRONT_THEME_SCHEMA_VERSION;
  locale: 'ar-DZ' | 'fr-DZ' | 'en-DZ';
  direction: 'RTL' | 'LTR';
  tokens: StorefrontThemeTokens;
  templates: Record<StorefrontPageType, StorefrontThemeTemplate>;
}

export interface StorefrontThemeReadResult {
  theme: StorefrontThemeV1;
  source: 'PERSISTED' | 'DEFAULT';
  warning: string | null;
}

export interface StorefrontThemeStoreIdentity {
  id: string;
  name: string;
  description: string | null;
  settings: unknown;
}
