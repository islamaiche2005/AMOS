import { BadRequestException } from '@nestjs/common';
import { STOREFRONT_SECTION_REGISTRY } from './storefront-theme.registry';
import {
  STOREFRONT_PAGE_TYPES,
  STOREFRONT_SECTION_TYPES,
  StorefrontPageType,
  StorefrontThemeBlock,
  StorefrontThemeSection,
  StorefrontThemeStoreIdentity,
  StorefrontThemeTokens,
  StorefrontThemeV1,
} from './storefront-theme.types';

const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const MAX_THEME_BYTES = 64 * 1024;
const MAX_SECTIONS_PER_TEMPLATE = 20;

function relativeLuminance(color: string): number {
  const channels = [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16) / 255)
    .map((channel) => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(left: string, right: string): number {
  const [lighter, darker] = [relativeLuminance(left), relativeLuminance(right)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function invalid(message: string): never {
  throw new BadRequestException(`Invalid storefront theme: ${message}`);
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(`${label} must be an object`);
  return value as Record<string, unknown>;
}

function exactKeys(value: Record<string, unknown>, allowed: readonly string[], label: string): void {
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length) invalid(`${label} contains unsupported field ${unknown[0]}`);
}

function textValue(value: unknown, label: string, max: number, optional = false): string | null {
  if (value === null && optional) return null;
  if (typeof value !== 'string') invalid(`${label} must be a string`);
  const valueText = (value as string).trim();
  if ((!optional && !valueText) || valueText.length > max) invalid(`${label} is outside its allowed length`);
  return valueText || null;
}

function booleanValue(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') invalid(`${label} must be boolean`);
  return value as boolean;
}

function enumValue<T extends string>(value: unknown, values: readonly T[], label: string): T {
  if (typeof value !== 'string' || !values.includes(value as T)) invalid(`${label} is unsupported`);
  return value as T;
}

function safeMediaUrl(value: unknown, label: string): string | null {
  const candidate = textValue(value, label, 2048, true);
  if (!candidate) return null;
  if (candidate.startsWith('/') && !candidate.startsWith('//')) return candidate;
  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      invalid(`${label} must be a safe image URL`);
    }
    return parsed.toString();
  } catch {
    return invalid(`${label} must be a safe image URL`);
  }
}

function safeStoreLink(value: unknown, storeId: string, label: string): string {
  const candidate = textValue(value, label, 512) as string;
  if (/^#[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(candidate)) return candidate;
  const storeRoot = `/store/${storeId}`;
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')
    || /%(?:2e|5c)/i.test(candidate)) {
    return invalid(`${label} must target the current storefront or a local anchor`);
  }
  const parsed = new URL(candidate, 'https://storefront.amos.invalid');
  if (parsed.pathname === storeRoot || parsed.pathname.startsWith(`${storeRoot}/`)) {
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  }
  return invalid(`${label} must target the current storefront or a local anchor`);
}

function validateTokens(value: unknown): StorefrontThemeTokens {
  const tokens = object(value, 'tokens');
  exactKeys(tokens, ['brand', 'font', 'baseSize', 'radius', 'contentWidth', 'sectionSpacing'], 'tokens');
  const brand = object(tokens.brand, 'tokens.brand');
  exactKeys(brand, ['primary', 'accent', 'surface', 'text'], 'tokens.brand');
  const color = (key: string) => {
    const result = textValue(brand[key], `tokens.brand.${key}`, 7) as string;
    if (!HEX_COLOR_PATTERN.test(result)) invalid(`tokens.brand.${key} must be a six-digit hex color`);
    return result.toLowerCase();
  };
  const primary = color('primary');
  const accent = color('accent');
  const surface = color('surface');
  const text = color('text');
  if (contrastRatio(primary, '#ffffff') < 4.5) invalid('tokens.brand.primary must contrast with white action text');
  if (contrastRatio(surface, text) < 4.5) invalid('tokens.brand.surface and text need accessible contrast');
  if (contrastRatio(surface, accent) < 3) invalid('tokens.brand.accent must remain visible on the surface');
  return {
    brand: { primary, accent, surface, text },
    font: enumValue(tokens.font, ['SYSTEM_ARABIC', 'SYSTEM_SANS', 'SERIF_DISPLAY'], 'tokens.font'),
    baseSize: enumValue(tokens.baseSize, ['COMPACT', 'COMFORTABLE', 'SPACIOUS'], 'tokens.baseSize'),
    radius: enumValue(tokens.radius, ['NONE', 'SMALL', 'MEDIUM'], 'tokens.radius'),
    contentWidth: enumValue(tokens.contentWidth, ['STANDARD', 'WIDE'], 'tokens.contentWidth'),
    sectionSpacing: enumValue(tokens.sectionSpacing, ['COMPACT', 'COMFORTABLE', 'SPACIOUS'], 'tokens.sectionSpacing'),
  };
}

function validateBlocks(value: unknown, sectionType: StorefrontThemeSection['type'], storeId: string): StorefrontThemeBlock[] {
  if (!Array.isArray(value)) invalid(`${sectionType}.blocks must be an array`);
  const definition = STOREFRONT_SECTION_REGISTRY[sectionType];
  if (value.length > definition.maxBlocks) invalid(`${sectionType} has too many blocks`);
  const seen = new Set<string>();
  return value.map((raw, index) => {
    const block = object(raw, `${sectionType}.blocks[${index}]`);
    exactKeys(block, ['id', 'type', 'version', 'settings'], `${sectionType}.blocks[${index}]`);
    const id = textValue(block.id, `${sectionType}.blocks[${index}].id`, 64) as string;
    if (!ID_PATTERN.test(id) || seen.has(id)) invalid(`${sectionType} block ids must be stable and unique`);
    seen.add(id);
    const type = enumValue(block.type, definition.allowedBlockTypes, `${sectionType}.blocks[${index}].type`);
    if (block.version !== 1) invalid(`${sectionType}.blocks[${index}].version is unsupported`);
    const settings = object(block.settings, `${sectionType}.blocks[${index}].settings`);
    exactKeys(settings, type === 'CTA' ? ['label', 'href', 'variant'] : ['label', 'href'], `${sectionType}.blocks[${index}].settings`);
    return {
      id,
      type,
      version: 1,
      settings: {
        label: textValue(settings.label, `${sectionType}.blocks[${index}].settings.label`, 80) as string,
        href: safeStoreLink(settings.href, storeId, `${sectionType}.blocks[${index}].settings.href`),
        ...(type === 'CTA' ? {
          variant: enumValue(settings.variant ?? 'PRIMARY', ['PRIMARY', 'SECONDARY'] as const, `${sectionType}.blocks[${index}].settings.variant`),
        } : {}),
      },
    };
  });
}

function validateSettings(
  sectionType: StorefrontThemeSection['type'],
  value: unknown,
): Record<string, string | number | boolean | null> {
  const settings = object(value, `${sectionType}.settings`);
  exactKeys(settings, STOREFRONT_SECTION_REGISTRY[sectionType].settingKeys, `${sectionType}.settings`);
  switch (sectionType) {
    case 'HEADER': return {
      announcement: textValue(settings.announcement, 'HEADER.settings.announcement', 160, true),
      showLogo: booleanValue(settings.showLogo, 'HEADER.settings.showLogo'),
      showStoreName: booleanValue(settings.showStoreName, 'HEADER.settings.showStoreName'),
    };
    case 'HERO': return {
      eyebrow: textValue(settings.eyebrow, 'HERO.settings.eyebrow', 80, true),
      heading: textValue(settings.heading, 'HERO.settings.heading', 120),
      text: textValue(settings.text, 'HERO.settings.text', 600, true),
      imageUrl: safeMediaUrl(settings.imageUrl, 'HERO.settings.imageUrl'),
      alignment: enumValue(settings.alignment, ['START', 'CENTER'], 'HERO.settings.alignment'),
    };
    case 'PRODUCT_GRID': {
      if (!Number.isInteger(settings.limit) || (settings.limit as number) < 1 || (settings.limit as number) > 24) {
        invalid('PRODUCT_GRID.settings.limit must be between 1 and 24');
      }
      return {
        title: textValue(settings.title, 'PRODUCT_GRID.settings.title', 120),
        eyebrow: textValue(settings.eyebrow, 'PRODUCT_GRID.settings.eyebrow', 80, true),
        limit: settings.limit as number,
        showSearch: booleanValue(settings.showSearch, 'PRODUCT_GRID.settings.showSearch'),
        showCategories: booleanValue(settings.showCategories, 'PRODUCT_GRID.settings.showCategories'),
      };
    }
    case 'TEXT': return {
      eyebrow: textValue(settings.eyebrow, 'TEXT.settings.eyebrow', 80, true),
      heading: textValue(settings.heading, 'TEXT.settings.heading', 120),
      body: textValue(settings.body, 'TEXT.settings.body', 2000),
      alignment: enumValue(settings.alignment, ['START', 'CENTER'], 'TEXT.settings.alignment'),
    };
    case 'BANNER': return {
      heading: textValue(settings.heading, 'BANNER.settings.heading', 120),
      text: textValue(settings.text, 'BANNER.settings.text', 600, true),
      imageUrl: safeMediaUrl(settings.imageUrl, 'BANNER.settings.imageUrl'),
      tone: enumValue(settings.tone, ['PRIMARY', 'ACCENT', 'NEUTRAL'], 'BANNER.settings.tone'),
    };
    case 'FOOTER': return {
      showDescription: booleanValue(settings.showDescription, 'FOOTER.settings.showDescription'),
      legalText: textValue(settings.legalText, 'FOOTER.settings.legalText', 300, true),
    };
  }
}

function validateTemplate(value: unknown, page: StorefrontPageType, storeId: string) {
  const template = object(value, `templates.${page}`);
  exactKeys(template, ['sections'], `templates.${page}`);
  if (!Array.isArray(template.sections) || template.sections.length > MAX_SECTIONS_PER_TEMPLATE) {
    invalid(`templates.${page}.sections must contain at most ${MAX_SECTIONS_PER_TEMPLATE} sections`);
  }
  const seen = new Set<string>();
  const sections = template.sections.map((raw, index): StorefrontThemeSection => {
    const section = object(raw, `templates.${page}.sections[${index}]`);
    exactKeys(section, ['id', 'type', 'version', 'enabled', 'settings', 'blocks'], `templates.${page}.sections[${index}]`);
    const id = textValue(section.id, `templates.${page}.sections[${index}].id`, 64) as string;
    if (!ID_PATTERN.test(id) || seen.has(id)) invalid(`templates.${page} section ids must be stable and unique`);
    seen.add(id);
    const type = enumValue(section.type, STOREFRONT_SECTION_TYPES, `templates.${page}.sections[${index}].type`);
    const definition = STOREFRONT_SECTION_REGISTRY[type];
    if (!definition.allowedPages.includes(page)) invalid(`${type} is not allowed on ${page}`);
    if (section.version !== definition.version) invalid(`${type} version is unsupported`);
    return {
      id,
      type,
      version: 1,
      enabled: booleanValue(section.enabled, `${type}.enabled`),
      settings: validateSettings(type, section.settings),
      blocks: validateBlocks(section.blocks, type, storeId),
    };
  });
  const enabled = sections.filter((section) => section.enabled);
  if (enabled[0]?.type !== 'HEADER' || enabled[enabled.length - 1]?.type !== 'FOOTER') {
    invalid(`${page} must keep an enabled HEADER first and FOOTER last`);
  }
  if (enabled.filter((section) => section.type === 'HEADER').length !== 1
    || enabled.filter((section) => section.type === 'FOOTER').length !== 1) {
    invalid(`${page} must contain exactly one enabled HEADER and FOOTER`);
  }
  return { sections };
}

export function validateStorefrontTheme(input: unknown, storeId: string): StorefrontThemeV1 {
  let serialized: string;
  try { serialized = JSON.stringify(input); } catch { return invalid('theme must be serializable'); }
  if (Buffer.byteLength(serialized, 'utf8') > MAX_THEME_BYTES) invalid('theme exceeds 64 KiB');
  const theme = object(input, 'theme');
  exactKeys(theme, ['themeSchemaVersion', 'locale', 'direction', 'tokens', 'templates'], 'theme');
  if (theme.themeSchemaVersion !== 1) invalid('themeSchemaVersion is unsupported');
  const locale = enumValue(theme.locale, ['ar-DZ', 'fr-DZ', 'en-DZ'] as const, 'locale');
  const direction = enumValue(theme.direction, ['RTL', 'LTR'] as const, 'direction');
  if ((locale === 'ar-DZ' && direction !== 'RTL') || (locale !== 'ar-DZ' && direction !== 'LTR')) {
    invalid('locale and direction are inconsistent');
  }
  const templates = object(theme.templates, 'templates');
  exactKeys(templates, STOREFRONT_PAGE_TYPES, 'templates');
  for (const page of STOREFRONT_PAGE_TYPES) {
    if (!(page in templates)) invalid(`templates.${page} is required`);
  }
  return {
    themeSchemaVersion: 1,
    locale,
    direction,
    tokens: validateTokens(theme.tokens),
    templates: Object.fromEntries(STOREFRONT_PAGE_TYPES.map((page) => [
      page,
      validateTemplate(templates[page], page, storeId),
    ])) as StorefrontThemeV1['templates'],
  };
}

function legacyColor(settings: unknown, key: 'primaryColor' | 'accentColor', fallback: string): string {
  const root = settings && typeof settings === 'object' && !Array.isArray(settings)
    ? settings as Record<string, unknown> : {};
  const legacy = root.storefront && typeof root.storefront === 'object' && !Array.isArray(root.storefront)
    ? root.storefront as Record<string, unknown> : {};
  const value = legacy[key] ?? root[key];
  return typeof value === 'string' && HEX_COLOR_PATTERN.test(value) ? value.toLowerCase() : fallback;
}

export function defaultStorefrontTheme(store: StorefrontThemeStoreIdentity): StorefrontThemeV1 {
  const surface = '#f7f5ef';
  const primaryCandidate = legacyColor(store.settings, 'primaryColor', '#155e75');
  const accentCandidate = legacyColor(store.settings, 'accentColor', '#b45309');
  const primary = contrastRatio(primaryCandidate, '#ffffff') >= 4.5 ? primaryCandidate : '#155e75';
  const accent = contrastRatio(accentCandidate, surface) >= 3 ? accentCandidate : '#b45309';
  const header = (page: string): StorefrontThemeSection => ({
    id: `${page.toLowerCase()}-header`, type: 'HEADER', version: 1, enabled: true,
    settings: { announcement: 'الدفع عند الاستلام · التوصيل إلى 58 ولاية', showLogo: true, showStoreName: true },
    blocks: [
      { id: `${page.toLowerCase()}-products`, type: 'LINK', version: 1, settings: { label: 'المنتجات', href: `/store/${store.id}` } },
      { id: `${page.toLowerCase()}-cart`, type: 'LINK', version: 1, settings: { label: 'السلة', href: `/store/${store.id}/cart` } },
    ],
  });
  const footer = (page: string): StorefrontThemeSection => ({
    id: `${page.toLowerCase()}-footer`, type: 'FOOTER', version: 1, enabled: true,
    settings: { showDescription: true, legalText: 'الأسعار والتوصيل يتحقق منهما خادم AMOS عند تأكيد الطلب.' },
    blocks: [{ id: `${page.toLowerCase()}-home`, type: 'LINK', version: 1, settings: { label: 'العودة للمتجر', href: `/store/${store.id}` } }],
  });
  const shell = (page: StorefrontPageType) => ({ sections: [header(page), footer(page)] });
  return {
    themeSchemaVersion: 1,
    locale: 'ar-DZ',
    direction: 'RTL',
    tokens: {
      brand: {
        primary,
        accent,
        surface,
        text: '#1c1917',
      },
      font: 'SYSTEM_ARABIC',
      baseSize: 'COMFORTABLE',
      radius: 'NONE',
      contentWidth: 'WIDE',
      sectionSpacing: 'COMFORTABLE',
    },
    templates: {
      HOME: { sections: [
        header('HOME'),
        {
          id: 'home-hero', type: 'HERO', version: 1, enabled: true,
          settings: {
            eyebrow: 'متجر جزائري · دفع عند الاستلام', heading: store.name,
            text: store.description || 'اختيارات موثوقة، سعر واضح، وتأكيد هاتفي قبل الشحن.',
            imageUrl: null, alignment: 'START',
          },
          blocks: [{ id: 'home-hero-catalog', type: 'CTA', version: 1, settings: { label: 'تصفح المنتجات', href: '#catalog', variant: 'PRIMARY' } }],
        },
        {
          id: 'home-products', type: 'PRODUCT_GRID', version: 1, enabled: true,
          settings: { title: 'المنتجات المتاحة', eyebrow: 'الكتالوج', limit: 12, showSearch: true, showCategories: true }, blocks: [],
        },
        {
          id: 'home-text', type: 'TEXT', version: 1, enabled: true,
          settings: { eyebrow: 'تجربة واضحة', heading: 'قرار شراء أبسط', body: 'السعر والمخزون والتوصيل تُحتسب من المصدر الموثوق قبل إنشاء الطلب.', alignment: 'CENTER' }, blocks: [],
        },
        {
          id: 'home-banner', type: 'BANNER', version: 1, enabled: true,
          settings: { heading: 'الدفع عند الاستلام', text: 'نؤكد طلبك قبل التجهيز والشحن.', imageUrl: null, tone: 'PRIMARY' }, blocks: [],
        },
        footer('HOME'),
      ] },
      PRODUCT: shell('PRODUCT'),
      CATALOG: { sections: [header('CATALOG'), {
        id: 'catalog-products', type: 'PRODUCT_GRID', version: 1, enabled: true,
        settings: { title: 'كل المنتجات', eyebrow: 'الكتالوج', limit: 12, showSearch: true, showCategories: true }, blocks: [],
      }, footer('CATALOG')] },
      CART: shell('CART'),
      CHECKOUT: shell('CHECKOUT'),
      SUCCESS: shell('SUCCESS'),
    },
  };
}

export function resolveStorefrontTheme(store: StorefrontThemeStoreIdentity) {
  const settings = store.settings && typeof store.settings === 'object' && !Array.isArray(store.settings)
    ? store.settings as Record<string, unknown> : {};
  if (settings.storefrontTheme !== undefined) {
    try {
      return { theme: validateStorefrontTheme(settings.storefrontTheme, store.id), source: 'PERSISTED' as const, warning: null };
    } catch {
      return {
        theme: defaultStorefrontTheme(store), source: 'DEFAULT' as const,
        warning: 'The stored theme is invalid or uses an unsupported version; the safe default is active.',
      };
    }
  }
  return { theme: defaultStorefrontTheme(store), source: 'DEFAULT' as const, warning: null };
}
