import { BadRequestException } from '@nestjs/common';
import { ShippingPricingDeliveryMode } from '@prisma/client';
import {
  buildCheckoutRequestHash,
  buildSelectedAttributes,
  buildShippingSnapshot,
  formatOrderNumber,
  hashIdempotencyKey,
  readShippingSnapshot,
} from './order-commercial-integrity';

describe('order commercial integrity helpers', () => {
  it('hashes rather than persists the raw idempotency key', () => {
    const rawKey = 'checkout-secret-looking-key';
    const hash = hashIdempotencyKey(rawKey);

    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain(rawKey);
    expect(hashIdempotencyKey(`  ${rawKey}  `)).toBe(hash);
  });

  it('requires a bounded non-empty idempotency key', () => {
    expect(() => hashIdempotencyKey('')).toThrow(BadRequestException);
    expect(() => hashIdempotencyKey('x'.repeat(256))).toThrow(BadRequestException);
  });

  it('builds a stable request hash independent of object key and cart order', () => {
    const first = buildCheckoutRequestHash({
      tenantId: 'tenant-1',
      storeId: 'store-1',
      actorId: 'actor-1',
      order: {
        customerName: 'Amina',
        items: [
          { productId: 'product-2', productVariantId: 'variant-2', quantity: 1 },
          { productId: 'product-1', productVariantId: 'variant-1', quantity: 2 },
        ],
      },
      context: { currency: 'DZD', shippingPricing: { deliveryMode: 'HOME' } },
    });
    const second = buildCheckoutRequestHash({
      tenantId: 'tenant-1',
      storeId: 'store-1',
      actorId: 'actor-1',
      order: {
        items: [
          { quantity: 2, productVariantId: 'variant-1', productId: 'product-1' },
          { quantity: 1, productVariantId: 'variant-2', productId: 'product-2' },
        ],
        customerName: 'Amina',
      },
      context: { shippingPricing: { deliveryMode: 'HOME' }, currency: 'DZD' },
    });

    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
  });

  it('scopes the request hash to tenant, store, and actor context', () => {
    const common = {
      order: { items: [{ productId: 'p', productVariantId: 'v', quantity: 1 }] },
      context: { currency: 'DZD' },
    };
    const base = buildCheckoutRequestHash({
      tenantId: 'tenant-1', storeId: 'store-1', actorId: 'actor-1', ...common,
    });

    expect(buildCheckoutRequestHash({
      tenantId: 'tenant-2', storeId: 'store-1', actorId: 'actor-1', ...common,
    })).not.toBe(base);
    expect(buildCheckoutRequestHash({
      tenantId: 'tenant-1', storeId: 'store-2', actorId: 'actor-1', ...common,
    })).not.toBe(base);
    expect(buildCheckoutRequestHash({
      tenantId: 'tenant-1', storeId: 'store-1', actorId: 'actor-2', ...common,
    })).not.toBe(base);
  });

  it('sorts selected attribute evidence by stable identifiers', () => {
    const attributes = buildSelectedAttributes([
      {
        attributeValue: {
          id: 'value-size-l', value: 'L',
          attribute: { id: 'attribute-size', name: 'Size' },
        },
      },
      {
        attributeValue: {
          id: 'value-black', value: 'Black',
          attribute: { id: 'attribute-color', name: 'Color' },
        },
      },
    ]);

    expect(attributes).toEqual([
      {
        attributeId: 'attribute-color', attributeName: 'Color',
        valueId: 'value-black', value: 'Black',
      },
      {
        attributeId: 'attribute-size', attributeName: 'Size',
        valueId: 'value-size-l', value: 'L',
      },
    ]);
  });

  it('preserves an explicit empty attribute snapshot for a variant with no options', () => {
    expect(buildSelectedAttributes([])).toEqual([]);
  });

  it('creates a deterministic shipping quote fingerprint without secrets', () => {
    const common = {
      deliveryMode: ShippingPricingDeliveryMode.HOME,
      amount: '450.00',
      currency: 'DZD',
      wilayaId: 'wilaya-16',
      wilayaCode: 16,
      commune: 'Alger Centre',
      storeShippingProviderId: 'provider-1',
      explicitFreeShipping: false,
      freeShippingSource: null,
    } as const;
    const first = buildShippingSnapshot({
      ...common,
      lines: [
        { productId: 'p2', productVariantId: 'v2', ruleId: 'r2', amount: '450.00', explicitFreeShipping: false },
        { productId: 'p1', productVariantId: 'v1', ruleId: 'r1', amount: '400.00', explicitFreeShipping: false },
      ],
    });
    const second = buildShippingSnapshot({
      ...common,
      lines: [...first.lines].reverse(),
    });

    expect(second.quoteFingerprint).toBe(first.quoteFingerprint);
    expect(first.quoteFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(first)).not.toMatch(/token|secret|credential/i);
    expect(readShippingSnapshot(first)).toEqual(first);
  });

  it('changes the quote fingerprint when an authoritative shipping input changes', () => {
    const base = {
      deliveryMode: ShippingPricingDeliveryMode.HOME,
      amount: '450.00',
      currency: 'DZD',
      wilayaId: 'wilaya-16',
      wilayaCode: 16,
      commune: 'Alger Centre',
      storeShippingProviderId: null,
      explicitFreeShipping: false,
      freeShippingSource: null,
      lines: [{ productId: 'p1', productVariantId: 'v1', ruleId: 'r1', amount: '450.00', explicitFreeShipping: false }],
    } as const;
    const fingerprint = buildShippingSnapshot(base).quoteFingerprint;

    expect(buildShippingSnapshot({ ...base, amount: '500.00' }).quoteFingerprint).not.toBe(fingerprint);
    expect(buildShippingSnapshot({
      ...base,
      deliveryMode: ShippingPricingDeliveryMode.STOP_DESK,
    }).quoteFingerprint).not.toBe(fingerprint);
    expect(buildShippingSnapshot({
      ...base,
      lines: [{ ...base.lines[0], ruleId: 'r2' }],
    }).quoteFingerprint).not.toBe(fingerprint);
  });

  it('derives readable deterministic order numbers from the store sequence', () => {
    expect(formatOrderNumber('store-a', 12)).toBe('ORD-STOREA-000012');
    expect(() => formatOrderNumber('store-a', 0)).toThrow(BadRequestException);
  });

  it('rejects malformed legacy shipping snapshots at the read boundary', () => {
    expect(readShippingSnapshot(null)).toBeNull();
    expect(readShippingSnapshot({ version: 1, amount: 0 })).toBeNull();
  });
});
