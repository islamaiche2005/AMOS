'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StorefrontCartItem } from '@/types/storefront';

interface CartContextValue {
  ready: boolean;
  items: StorefrontCartItem[];
  count: number;
  add: (item: Omit<StorefrontCartItem, 'quantity'>, quantity: number) => void;
  update: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const ACTIVE_STORE_KEY = 'amos:storefront-cart:active-store';

function validCart(value: unknown): StorefrontCartItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is StorefrontCartItem => Boolean(
    item && typeof item === 'object'
    && typeof item.productId === 'string'
    && typeof item.variantId === 'string'
    && typeof item.productName === 'string'
    && Number.isFinite(item.unitPrice)
    && Number.isInteger(item.quantity)
    && item.quantity > 0
    && item.quantity <= 100,
  )).slice(0, 50);
}

export function StorefrontCartProvider({ storeId, children }: { storeId: string; children: React.ReactNode }) {
  const storageKey = `amos:storefront-cart:${storeId}`;
  const [items, setItems] = useState<StorefrontCartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const previousStore = localStorage.getItem(ACTIVE_STORE_KEY);
    if (previousStore && previousStore !== storeId) {
      localStorage.removeItem(`amos:storefront-cart:${previousStore}`);
    }
    localStorage.setItem(ACTIVE_STORE_KEY, storeId);
    try {
      setItems(validCart(JSON.parse(localStorage.getItem(storageKey) || '[]')));
    } catch {
      localStorage.removeItem(storageKey);
      setItems([]);
    }
    setReady(true);
  }, [storageKey, storeId]);

  useEffect(() => {
    if (ready) localStorage.setItem(storageKey, JSON.stringify(items));
  }, [items, ready, storageKey]);

  const add = useCallback((item: Omit<StorefrontCartItem, 'quantity'>, quantity: number) => {
    const safeQuantity = Math.max(1, Math.min(100, Math.trunc(quantity)));
    setItems((current) => {
      const existing = current.find((entry) => entry.variantId === item.variantId);
      if (existing) {
        return current.map((entry) => entry.variantId === item.variantId
          ? { ...entry, quantity: Math.min(100, entry.quantity + safeQuantity) }
          : entry);
      }
      return [...current, { ...item, quantity: safeQuantity }].slice(0, 50);
    });
  }, []);

  const update = useCallback((variantId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((current) => current.filter((item) => item.variantId !== variantId));
      return;
    }
    setItems((current) => current.map((item) => item.variantId === variantId
      ? { ...item, quantity: Math.min(100, Math.trunc(quantity)) }
      : item));
  }, []);

  const remove = useCallback((variantId: string) => {
    setItems((current) => current.filter((item) => item.variantId !== variantId));
  }, []);
  const clear = useCallback(() => setItems([]), []);
  const value = useMemo(() => ({
    ready,
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    add,
    update,
    remove,
    clear,
  }), [add, clear, items, ready, remove, update]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useStorefrontCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('Storefront cart must be used inside its provider');
  return context;
}
