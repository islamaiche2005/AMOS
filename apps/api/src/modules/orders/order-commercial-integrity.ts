import { BadRequestException } from '@nestjs/common';
import { createHash } from 'crypto';
import { ShippingPricingDeliveryMode } from '@prisma/client';

const MAX_IDEMPOTENCY_KEY_LENGTH = 255;
const MAX_SELECTED_ATTRIBUTES = 50;
const MAX_ATTRIBUTE_TEXT_LENGTH = 256;

export interface CheckoutIdempotencyContext {
  keyHash: string;
  requestHash: string;
  cachedOrderId?: string;
}

export interface SelectedAttributeSnapshot {
  attributeId: string;
  attributeName: string;
  valueId: string;
  value: string;
}

export interface VariantAttributeLinkForSnapshot {
  attributeValue: {
    id: string;
    value: string;
    attribute: {
      id: string;
      name: string;
    };
  };
}

export interface ShippingLineSnapshot {
  productId: string;
  productVariantId: string;
  ruleId: string;
  amount: string;
  explicitFreeShipping: boolean;
}

export interface ShippingCommercialSnapshot {
  version: 1;
  deliveryMode: ShippingPricingDeliveryMode;
  amount: string;
  currency: string;
  wilayaId: string;
  wilayaCode: number;
  commune: string | null;
  storeShippingProviderId: string | null;
  explicitFreeShipping: boolean;
  freeShippingSource: 'RULE' | 'COUPON' | null;
  lines: ShippingLineSnapshot[];
  quoteFingerprint: string;
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function hashIdempotencyKey(rawKey: string): string {
  const normalized = rawKey?.trim();
  if (!normalized) {
    throw new BadRequestException('Idempotency-Key header is required');
  }
  if (normalized.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    throw new BadRequestException('Idempotency-Key header is too long');
  }
  return sha256Hex(normalized);
}

export function stableSerialize(value: unknown): string {
  return JSON.stringify(normalizeStable(value));
}

export function hashCanonicalValue(value: unknown): string {
  return sha256Hex(stableSerialize(value));
}

function normalizeStable(value: unknown): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new BadRequestException('Canonical data contains an invalid number');
    return value;
  }
  if (Array.isArray(value)) return value.map((entry) => normalizeStable(entry));
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const normalized: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const entry = (value as Record<string, unknown>)[key];
      if (entry !== undefined) normalized[key] = normalizeStable(entry);
    }
    return normalized;
  }
  throw new BadRequestException('Canonical data contains an unsupported value');
}

export function buildCheckoutRequestHash(input: {
  tenantId: string;
  storeId: string;
  actorId: string;
  order: Record<string, unknown>;
  context: Record<string, unknown>;
}): string {
  const order = {
    ...input.order,
    items: Array.isArray(input.order.items)
      ? [...input.order.items].sort((left: any, right: any) => {
          const leftKey = `${left.productId}:${left.productVariantId}:${left.quantity}`;
          const rightKey = `${right.productId}:${right.productVariantId}:${right.quantity}`;
          return leftKey.localeCompare(rightKey);
        })
      : input.order.items,
  };
  return hashCanonicalValue({
    version: 1,
    tenantId: input.tenantId,
    storeId: input.storeId,
    actorId: input.actorId,
    order,
    context: input.context,
  });
}

export function formatOrderNumber(storeId: string, sequence: number): string {
  if (!storeId || !Number.isSafeInteger(sequence) || sequence <= 0) {
    throw new BadRequestException('A valid store sequence is required');
  }
  const stableStoreId = storeId.replace(/-/g, '').toUpperCase();
  return `ORD-${stableStoreId}-${sequence.toString().padStart(6, '0')}`;
}

export function buildSelectedAttributes(
  links: VariantAttributeLinkForSnapshot[],
): SelectedAttributeSnapshot[] {
  if (links.length > MAX_SELECTED_ATTRIBUTES) {
    throw new BadRequestException('Variant has too many selected attributes to snapshot safely');
  }

  return links
    .map((link) => {
      const attributeName = link.attributeValue.attribute.name;
      const value = link.attributeValue.value;
      if (!attributeName || !value
        || attributeName.length > MAX_ATTRIBUTE_TEXT_LENGTH
        || value.length > MAX_ATTRIBUTE_TEXT_LENGTH) {
        throw new BadRequestException('Variant contains invalid selected attribute evidence');
      }
      return {
        attributeId: link.attributeValue.attribute.id,
        attributeName,
        valueId: link.attributeValue.id,
        value,
      };
    })
    .sort((left, right) => left.attributeId.localeCompare(right.attributeId)
      || left.valueId.localeCompare(right.valueId));
}

export function buildShippingSnapshot(
  input: Omit<ShippingCommercialSnapshot, 'version' | 'quoteFingerprint'>,
): ShippingCommercialSnapshot {
  const canonical = {
    version: 1 as const,
    ...input,
    lines: [...input.lines].sort((left, right) =>
      left.productId.localeCompare(right.productId)
      || left.productVariantId.localeCompare(right.productVariantId)
      || left.ruleId.localeCompare(right.ruleId)),
  };
  return {
    ...canonical,
    quoteFingerprint: hashCanonicalValue(canonical),
  };
}

export function readShippingSnapshot(value: unknown): ShippingCommercialSnapshot | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const candidate = value as Partial<ShippingCommercialSnapshot>;
  if (candidate.version !== 1
    || !Object.values(ShippingPricingDeliveryMode).includes(candidate.deliveryMode as ShippingPricingDeliveryMode)
    || typeof candidate.amount !== 'string'
    || typeof candidate.currency !== 'string'
    || typeof candidate.quoteFingerprint !== 'string'
    || !Array.isArray(candidate.lines)) return null;
  return candidate as ShippingCommercialSnapshot;
}
