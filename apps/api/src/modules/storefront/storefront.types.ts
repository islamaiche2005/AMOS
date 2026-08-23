import { StorefrontThemeV1 } from '../storefront-theme/storefront-theme.types';

export interface StorefrontBranding {
  primaryColor: string;
  accentColor: string;
}

export interface PublicStorefrontStore {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  branding: StorefrontBranding;
  theme: StorefrontThemeV1;
  currency: 'DZD';
  deliveryModes: readonly ['HOME', 'STOP_DESK'];
}

export interface PublicStorefrontImage {
  url: string;
  alt: string;
}

export interface PublicStorefrontVariant {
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
