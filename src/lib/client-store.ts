"use client";
import { useSyncExternalStore } from "react";

/**
 * Browser-side persistence for guests: cart lines & favorites (localStorage).
 * Only ids/quantities are stored — prices and availability are always re-validated on the server.
 */
export type CartLine = { productId: number; variantId: number | null; colorId: number | null; qty: number; /** category slug the product was found through */ src?: string | null };

const KEYS = { cart: "vz_cart_v1", fav: "vz_fav_v1" } as const;
type Key = keyof typeof KEYS;
const listeners = new Set<() => void>();
const cache: Partial<Record<Key, unknown>> = {};

function read<T>(k: Key, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  if (cache[k] !== undefined) return cache[k] as T;
  try {
    const v = JSON.parse(localStorage.getItem(KEYS[k]) ?? "null");
    cache[k] = sanitize(k, v) ?? fallback;
  } catch { cache[k] = fallback; }
  return cache[k] as T;
}
function sanitize(k: Key, v: unknown) {
  if (!Array.isArray(v)) return null;
  if (k === "fav") return v.filter((x) => Number.isInteger(x) && x > 0).slice(0, 200);
  return v.filter((l) => l && Number.isInteger(l.productId) && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 99).slice(0, 100);
}
function write(k: Key, v: unknown) {
  cache[k] = v;
  try { localStorage.setItem(KEYS[k], JSON.stringify(v)); } catch { /* quota / private mode */ }
  listeners.forEach((l) => l());
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    const k = (Object.keys(KEYS) as Key[]).find((x) => KEYS[x] === e.key);
    if (k) { delete cache[k]; listeners.forEach((l) => l()); }
  });
}
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const EMPTY: never[] = [];

export function useCart() {
  return useSyncExternalStore(subscribe, () => read<CartLine[]>("cart", EMPTY), () => EMPTY);
}
export function useFavorites() {
  return useSyncExternalStore(subscribe, () => read<number[]>("fav", EMPTY), () => EMPTY);
}

export const cart = {
  add(line: Omit<CartLine, "qty">, qty = 1) {
    const cur = read<CartLine[]>("cart", []);
    const i = cur.findIndex((l) => l.productId === line.productId && l.variantId === line.variantId && l.colorId === line.colorId);
    const next = [...cur];
    if (i > -1) next[i] = { ...next[i], qty: Math.min(99, next[i].qty + qty), src: next[i].src ?? line.src ?? null };
    else next.push({ ...line, qty });
    write("cart", next);
  },
  setQty(index: number, qty: number) {
    const next = [...read<CartLine[]>("cart", [])];
    if (!next[index]) return;
    if (qty <= 0) next.splice(index, 1); else next[index] = { ...next[index], qty: Math.min(99, qty) };
    write("cart", next);
  },
  replace(index: number, line: Partial<CartLine>) {
    const next = [...read<CartLine[]>("cart", [])];
    if (!next[index]) return;
    next[index] = { ...next[index], ...line };
    write("cart", next);
  },
  remove(index: number) { cart.setQty(index, 0); },
  set(lines: CartLine[]) { write("cart", lines); },
  clear() { write("cart", []); },
};

export const favorites = {
  toggle(id: number) {
    const cur = read<number[]>("fav", []);
    write("fav", cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur]);
  },
  clear() { write("fav", []); },
  set(ids: number[]) { write("fav", ids); },
};

/** "Buy now": a single line checked out on its own, without touching the cart (per browser tab). */
const BUY_NOW = "vz_buynow_v1";
export const buyNow = {
  set(line: CartLine) { try { sessionStorage.setItem(BUY_NOW, JSON.stringify([line])); } catch { /* private mode */ } },
  get(): CartLine[] | null { try { const v = JSON.parse(sessionStorage.getItem(BUY_NOW) ?? "null"); return Array.isArray(v) && v.length ? v : null; } catch { return null; } },
  clear() { try { sessionStorage.removeItem(BUY_NOW); } catch { /* ignore */ } },
};
