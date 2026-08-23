export type StorefrontPageType = 'HOME' | 'PRODUCT' | 'CATALOG' | 'CART' | 'CHECKOUT' | 'SUCCESS';
export type StorefrontSectionType = 'HEADER' | 'HERO' | 'PRODUCT_GRID' | 'TEXT' | 'BANNER' | 'FOOTER';

export interface StorefrontThemeBlock {
  id: string;
  type: 'LINK' | 'CTA';
  version: 1;
  settings: { label: string; href: string; variant?: 'PRIMARY' | 'SECONDARY' };
}

export interface StorefrontThemeSection {
  id: string;
  type: StorefrontSectionType;
  version: 1;
  enabled: boolean;
  settings: Record<string, string | number | boolean | null>;
  blocks: StorefrontThemeBlock[];
}

export interface StorefrontTheme {
  themeSchemaVersion: 1;
  locale: 'ar-DZ' | 'fr-DZ' | 'en-DZ';
  direction: 'RTL' | 'LTR';
  tokens: {
    brand: { primary: string; accent: string; surface: string; text: string };
    font: 'SYSTEM_ARABIC' | 'SYSTEM_SANS' | 'SERIF_DISPLAY';
    baseSize: 'COMPACT' | 'COMFORTABLE' | 'SPACIOUS';
    radius: 'NONE' | 'SMALL' | 'MEDIUM';
    contentWidth: 'STANDARD' | 'WIDE';
    sectionSpacing: 'COMPACT' | 'COMFORTABLE' | 'SPACIOUS';
  };
  templates: Record<StorefrontPageType, { sections: StorefrontThemeSection[] }>;
}

export interface StorefrontStore {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  branding: { primaryColor: string; accentColor: string };
  theme: StorefrontTheme;
  currency: 'DZD';
  deliveryModes: readonly ['HOME', 'STOP_DESK'];
}

export interface StorefrontImage {
  url: string;
  alt: string;
}

export interface StorefrontVariant {
  id: string;
  name: string | null;
  price: number;
  compareAtPrice: number | null;
  available: boolean;
  attributes: Array<{
    attributeId: string;
    name: string;
    valueId: string;
    value: string;
    meta: string | null;
  }>;
}

export interface StorefrontProductCard {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: { id: string; name: string; slug: string } | null;
  brand: { id: string; name: string; slug: string } | null;
  image: StorefrontImage | null;
  priceFrom: number | null;
  currency: 'DZD';
  available: boolean;
}

export interface StorefrontProduct extends Omit<StorefrontProductCard, 'image' | 'priceFrom'> {
  images: StorefrontImage[];
  variants: StorefrontVariant[];
  seo: {
    title: string;
    description: string | null;
    canonicalUrl: string | null;
    ogTitle: string | null;
    ogDescription: string | null;
    ogImage: string | null;
  };
}

export interface StorefrontCatalog {
  store: StorefrontStore;
  items: StorefrontProductCard[];
  filters: {
    categories: Array<{ id: string; name: string; slug: string }>;
    collections: Array<{ id: string; name: string; slug: string }>;
  };
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface StorefrontCartItem {
  productId: string;
  productSlug: string;
  productName: string;
  variantId: string;
  variantName: string | null;
  unitPrice: number;
  currency: 'DZD';
  image: StorefrontImage | null;
  quantity: number;
}

export interface AlgeriaWilaya {
  id: string;
  code: number;
  codeString: string;
  nameAr: string;
  nameFr: string;
}

export interface StorefrontOrderReceipt {
  orderReference: string;
  currency: string;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  total: number;
}
