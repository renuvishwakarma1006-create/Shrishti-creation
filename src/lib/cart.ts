import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

/**
 * Shopping cart for fixed-price items. It lives in this browser only and stores nothing but service ids and quantities;
 * prices are always set by the server at checkout, so nothing here can change what a customer pays.
 */
export type CartLine = { serviceId: string; quantity: number };
const KEY = 'shrishti-cart-v1';
const EVENT = 'shrishti-cart-changed';

export function readCart(): CartLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter((l): l is CartLine => !!l && typeof (l as CartLine).serviceId === 'string' && Number.isInteger((l as CartLine).quantity) && (l as CartLine).quantity > 0 && (l as CartLine).quantity <= 1000).slice(0, 20);
  } catch { return []; }
}
function write(lines: CartLine[]) { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* storage unavailable */ } window.dispatchEvent(new Event(EVENT)); }

export const addToCart = (serviceId: string, quantity = 1) => { const lines = readCart(); const hit = lines.find((l) => l.serviceId === serviceId); if (hit) hit.quantity = Math.min(1000, hit.quantity + quantity); else lines.push({ serviceId, quantity }); write(lines.slice(0, 20)); };
export const setQuantity = (serviceId: string, quantity: number) => write(readCart().map((l) => (l.serviceId === serviceId ? { ...l, quantity: Math.max(1, Math.min(1000, Math.floor(quantity) || 1)) } : l)));
export const removeFromCart = (serviceId: string) => write(readCart().filter((l) => l.serviceId !== serviceId));
export const clearCart = () => write([]);

export function useCart(): CartLine[] {
  const [lines, setLines] = useState<CartLine[]>(() => readCart());
  useEffect(() => { const on = () => setLines(readCart()); window.addEventListener(EVENT, on); window.addEventListener('storage', on); return () => { window.removeEventListener(EVENT, on); window.removeEventListener('storage', on); }; }, []);
  return lines;
}

/** Ids of services the owner marked fixed-price. Empty (and silent) until migration 009 is applied. */
export function useFixedPriceIds(): Set<string> {
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!supabase) return undefined;
    let live = true;
    void supabase.from('services').select('id, price_is_fixed').eq('price_is_fixed', true).eq('status', 'active').then(({ data, error }) => { if (live && !error) setIds(new Set(((data ?? []) as { id: string }[]).map((r) => r.id))); });
    return () => { live = false; };
  }, []);
  return ids;
}

export async function checkoutCart(input: { name: string; phone: string; website: string }, lines: CartLine[]): Promise<string> {
  if (!supabase) throw new Error('Buying online needs the live studio backend.');
  const { data, error } = await supabase.functions.invoke('payments', { body: { action: 'checkout-cart', items: lines, ...input } });
  if (!error && data && typeof (data as { token?: string }).token === 'string') return (data as { token: string }).token;
  const res = (error as { context?: unknown } | null)?.context;
  if (res instanceof Response) { try { const d = (await res.json()) as { error?: string }; if (d.error) throw new Error(d.error); } catch (e) { if (e instanceof Error && e.message) throw e; } }
  throw new Error('We could not create your order. Please try again.');
}
