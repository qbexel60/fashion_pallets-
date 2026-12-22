'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { MAX_QTY, type ChosenOption } from '../products/shop';

export type CartProductMeta = {
  id: string;
  name: string;
  price?: number;
  offerPrice?: number | null;
  image?: string;
  type?: string;
  /** Pieces in stock for a stock product. Left out for pre-orders, which have no limit. */
  stock?: number;
};

export type CartItem = {
  /** Product id plus the chosen options, so two sizes of one product are two lines. */
  key: string;
  product: CartProductMeta;
  /** The chosen options in the product's order, e.g. [{ name: 'Size', value: '38/39' }]. */
  options: ChosenOption[];
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  addToCart: (product: CartProductMeta, quantity?: number, options?: ChosenOption[]) => void;
  removeFromCart: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  clearCart: () => void;
  /** Takes names, prices and stock from the shop's current products and drops lines that are gone or sold out. */
  syncProducts: (products: CartProductMeta[]) => void;
  totalItems: number;
  /** The product being ordered with Order Now. While it is set, the drawer shows it alone, not the cart. */
  direct: CartItem | null;
  /** Opens the drawer to order one product, without touching the cart. */
  orderNow: (product: CartProductMeta, quantity?: number, options?: ChosenOption[]) => void;
  updateDirect: (quantity: number) => void;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

/** Key of a cart line: the product id plus the chosen options. */
export function cartLineKey(productId: string, options: ChosenOption[] = []): string {
  const chosen = options.map((option) => [option.name, option.value]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify([productId, ...chosen]);
}

/** Pieces of one product in the cart, over all its lines (sizes, colours). */
export function cartCount(items: CartItem[], productId: string): number {
  return items.reduce((sum, item) => (item.product.id === productId ? sum + item.quantity : sum), 0);
}

/** Most pieces a line can hold: what the product's stock leaves after its other lines. */
export function lineMax(items: CartItem[], line: Pick<CartItem, 'key' | 'product'>): number {
  const { stock } = line.product;
  if (stock === undefined) return MAX_QTY;
  const others = items.reduce(
    (sum, item) => (item.product.id === line.product.id && item.key !== line.key ? sum + item.quantity : sum),
    0,
  );
  return Math.max(0, Math.min(MAX_QTY, stock - others));
}

/** Keeps every product within its stock (earlier lines first) and drops empty lines. */
function fitToStock(items: CartItem[]): CartItem[] {
  const left = new Map<string, number>();
  let changed = false;
  const next: CartItem[] = [];
  for (const item of items) {
    const { id, stock } = item.product;
    const room = stock === undefined ? MAX_QTY : Math.min(MAX_QTY, left.get(id) ?? stock);
    const quantity = Math.min(item.quantity, room);
    if (stock !== undefined) left.set(id, Math.max(0, room - quantity));
    if (quantity < 1) {
      changed = true;
    } else if (quantity !== item.quantity) {
      changed = true;
      next.push({ ...item, quantity });
    } else {
      next.push(item);
    }
  }
  return changed ? next : items;
}

function sameMeta(a: CartProductMeta, b: CartProductMeta) {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.price === b.price &&
    (a.offerPrice ?? null) === (b.offerPrice ?? null) &&
    a.image === b.image &&
    a.type === b.type &&
    a.stock === b.stock
  );
}

/** Lines updated from the shop's current products; lines of products no longer in the shop are dropped. */
function withCatalog(items: CartItem[], catalog: Map<string, CartProductMeta> | null): CartItem[] {
  if (!catalog) return fitToStock(items);
  let changed = false;
  const next: CartItem[] = [];
  for (const item of items) {
    const product = catalog.get(item.product.id);
    if (!product) {
      changed = true;
    } else if (sameMeta(item.product, product)) {
      next.push(item);
    } else {
      changed = true;
      next.push({ ...item, product });
    }
  }
  return fitToStock(changed ? next : items);
}

/** Joins lines with the same key, adding up their pieces. */
function mergeLines(items: CartItem[]): CartItem[] {
  const byKey = new Map<string, CartItem>();
  for (const item of items) {
    const existing = byKey.get(item.key);
    byKey.set(item.key, existing ? { ...existing, quantity: existing.quantity + item.quantity } : item);
  }
  return [...byKey.values()];
}

// ---- Saving the cart in this browser ----

// Bump the version when the saved shape changes; older saves are then ignored.
const STORAGE_KEY = 'fp-cart-v1';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // a saved cart is dropped 7 days after its last change
const MAX_LINES = 100;

type SavedCart = { v: 1; savedAt: number; items: CartItem[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** A saved line checked field by field, or null when it is broken or empty. */
function parseLine(raw: unknown): CartItem | null {
  if (!isRecord(raw) || !isRecord(raw.product)) return null;
  const saved = raw.product;
  const id = typeof saved.id === 'string' ? saved.id.trim() : '';
  const name = typeof saved.name === 'string' ? saved.name.trim() : '';
  const quantity = isNumber(raw.quantity) ? Math.min(MAX_QTY, Math.floor(raw.quantity)) : 0;
  if (!id || !name || quantity < 1) return null;

  const product: CartProductMeta = { id, name };
  if (isNumber(saved.price)) product.price = saved.price;
  if (isNumber(saved.offerPrice)) product.offerPrice = saved.offerPrice;
  if (typeof saved.image === 'string') product.image = saved.image;
  if (typeof saved.type === 'string') product.type = saved.type;
  if (isNumber(saved.stock)) product.stock = Math.max(0, Math.floor(saved.stock));

  const options: ChosenOption[] = [];
  if (Array.isArray(raw.options)) {
    for (const option of raw.options) {
      if (!isRecord(option) || typeof option.name !== 'string' || typeof option.value !== 'string') return null;
      if (!option.name.trim() || !option.value.trim()) return null;
      options.push({ name: option.name, value: option.value });
    }
  }
  return { key: cartLineKey(id, options), product, options, quantity };
}

function readSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const saved: unknown = JSON.parse(raw);
    const age = isRecord(saved) && isNumber(saved.savedAt) ? Date.now() - saved.savedAt : NaN;
    if (!isRecord(saved) || saved.v !== 1 || !Array.isArray(saved.items) || !(age >= -60_000 && age < MAX_AGE_MS)) {
      window.localStorage.removeItem(STORAGE_KEY);
      return [];
    }
    const lines = saved.items.slice(0, MAX_LINES).map(parseLine);
    return fitToStock(mergeLines(lines.filter((line): line is CartItem => line !== null)));
  } catch {
    return [];
  }
}

function writeSavedCart(items: CartItem[]) {
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      const saved: SavedCart = { v: 1, savedAt: Date.now(), items };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    }
  } catch {
    // Storage is full or blocked (e.g. private mode): the cart still works for this visit.
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // The shop's current products, once the products page has passed them in (syncProducts).
  const catalog = useRef<Map<string, CartProductMeta> | null>(null);
  // What was last read from or written to storage, so unchanged carts aren't written again.
  const savedJson = useRef('');

  // Load the saved cart after the first render, so the server HTML and the first render match.
  // Lines already in the cart win, so loading twice (React Strict Mode in dev) changes nothing.
  useEffect(() => {
    const saved = readSavedCart();
    savedJson.current = JSON.stringify(saved);
    if (saved.length > 0) {
      setItems((current) => {
        const inCart = new Set(current.map((item) => item.key));
        const missing = saved.filter((item) => !inCart.has(item.key));
        return missing.length > 0 ? withCatalog([...missing, ...current], catalog.current) : current;
      });
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const json = JSON.stringify(items);
    if (json === savedJson.current) return;
    savedJson.current = json;
    writeSavedCart(items);
  }, [items, loaded]);

  const addToCart = useCallback((product: CartProductMeta, quantity: number = 1, options: ChosenOption[] = []) => {
    const key = cartLineKey(product.id, options);
    const add = Math.max(1, Math.floor(quantity) || 1);
    setItems((prev) => {
      // Every line of the product gets the newest details (price, stock).
      const next = prev.map((item) => (item.product.id === product.id ? { ...item, product } : item));
      const index = next.findIndex((item) => item.key === key);
      const current = index >= 0 ? next[index].quantity : 0;
      const quantityAfter = Math.min(current + add, lineMax(next, { key, product }));
      if (quantityAfter <= current) return prev; // nothing more fits (stock limit)
      if (index >= 0) {
        next[index] = { ...next[index], quantity: quantityAfter };
        return next;
      }
      return [...next, { key, product, options, quantity: quantityAfter }];
    });
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const updateQuantity = useCallback((key: string, quantity: number) => {
    setItems((prev) => {
      const index = prev.findIndex((item) => item.key === key);
      if (index < 0) return prev;
      const max = lineMax(prev, prev[index]);
      if (max < 1) return prev.filter((item) => item.key !== key);
      const wanted = Math.min(Math.max(1, Math.floor(quantity) || 1), max);
      if (wanted === prev[index].quantity) return prev;
      const next = [...prev];
      next[index] = { ...prev[index], quantity: wanted };
      return next;
    });
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const syncProducts = useCallback((products: CartProductMeta[]) => {
    const map = new Map(products.map((product) => [product.id, product]));
    catalog.current = map;
    setItems((prev) => withCatalog(prev, map));
  }, []);

  const totalItems = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);

  const [direct, setDirect] = useState<CartItem | null>(null);
  const orderNow = useCallback((product: CartProductMeta, quantity: number = 1, options: ChosenOption[] = []) => {
    const line = { key: cartLineKey(product.id, options), product, options, quantity: 1 };
    setDirect({ ...line, quantity: Math.min(Math.max(1, Math.floor(quantity) || 1), lineMax([], line)) });
    setIsOpen(true);
  }, []);
  const updateDirect = useCallback((quantity: number) => {
    setDirect((line) => line && { ...line, quantity: Math.min(Math.max(1, quantity), lineMax([], line)) });
  }, []);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => {
    setIsOpen(false);
    setDirect(null);
  }, []);
  const toggleCart = useCallback(() => setIsOpen((prev) => !prev), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      syncProducts,
      totalItems,
      direct,
      orderNow,
      updateDirect,
      isOpen,
      openCart,
      closeCart,
      toggleCart,
    }),
    [
      items,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      syncProducts,
      totalItems,
      direct,
      orderNow,
      updateDirect,
      isOpen,
      openCart,
      closeCart,
      toggleCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
