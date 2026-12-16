import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const CART_KEY = 'dmobile.cart.v1';
const readCart = () => { try { const list = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); return Array.isArray(list) ? list.filter(item => item && item.variantId && item.qty > 0) : []; } catch { return []; } };

/** Parses "#/store/shop?cat=Phones&q=iphone" -> { path: ['shop'], params } */
export function parseHash(hash = window.location.hash) {
  const raw = hash.replace(/^#\/?/, '');
  const [pathPart, query = ''] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  if (parts[0] === 'order' || parts[0] === 'store') parts.shift();   // "#/order" is the old link: it lands on the shop
  return { path: parts, params: Object.fromEntries(new URLSearchParams(query)) };
}
export const href = (path = '', params) => {
  const query = params ? new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString() : '';
  return `#/store${path ? `/${path}` : ''}${query ? `?${query}` : ''}`;
};

export function StoreProvider({ children }) {
  const [route, setRoute] = useState(parseHash);
  const [state, setState] = useState({ loading: true });
  const [cart, setCart] = useState(readCart);

  useEffect(() => { const sync = () => { setRoute(parseHash()); window.scrollTo({ top: 0 }); }; window.addEventListener('hashchange', sync); return () => window.removeEventListener('hashchange', sync); }, []);
  const load = useCallback(() => api.public.catalogue().then(data => setState({ data }), () => setState(current => current.data ? current : { failed: true })), []);
  useEffect(() => { load(); const timer = setInterval(load, 120000); return () => clearInterval(timer); }, [load]);
  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* private mode: the basket just will not persist */ } }, [cart]);

  const shop = state.data?.shop || { name: 'DMobile', tagline: '', logo: '/logo.jpeg', whatsapp: '', phone: '', address: '' };
  const products = state.data?.products || [];
  const variantIndex = useMemo(() => new Map(products.flatMap(product => product.variants.map(variant => [variant.id, { variant, product }]))), [products]);

  // Basket lines joined with live catalogue data; anything that sold out or disappeared is flagged, not silently dropped.
  const lines = useMemo(() => cart.map(item => {
    const hit = variantIndex.get(item.variantId);
    if (!hit) return state.data ? { ...item, missing: true } : null;
    const { variant, product } = hit;
    return { ...item, product, variant, qty: Math.min(item.qty, Math.max(variant.max, 0)) || item.qty, unavailable: variant.soldOut, price: variant.price };
  }).filter(Boolean), [cart, variantIndex, state.data]);
  const valid = lines.filter(line => !line.missing && !line.unavailable);
  const count = valid.reduce((sum, line) => sum + line.qty, 0);
  const total = valid.reduce((sum, line) => sum + line.price * line.qty, 0);

  const setQty = (variantId, qty) => setCart(list => qty <= 0 ? list.filter(item => item.variantId !== variantId) : list.some(item => item.variantId === variantId) ? list.map(item => item.variantId === variantId ? { ...item, qty } : item) : [...list, { variantId, qty }]);
  const add = (variantId, qty = 1) => { const hit = variantIndex.get(variantId); if (!hit) return; const have = cart.find(item => item.variantId === variantId)?.qty || 0; setQty(variantId, Math.min(hit.variant.max, have + qty)); };
  const clear = () => setCart([]);

  const value = { route, shop, products, loading: !!state.loading, failed: !!state.failed, reload: load, cart, lines, valid, count, total, add, setQty, clear, variantIndex };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const startingPrice = product => Math.min(...product.variants.filter(variant => !variant.soldOut).map(variant => variant.price), ...(product.variants.every(variant => variant.soldOut) ? product.variants.map(variant => variant.price) : []));
export const inStock = product => product.variants.some(variant => !variant.soldOut);
export const heroImage = product => product.imageUrl || product.variants.find(variant => variant.imageUrl)?.imageUrl || '';
