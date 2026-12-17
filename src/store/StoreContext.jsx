import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { useLocation } from '../router';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const CART_KEY = 'dmobile.cart.v1';
const readCart = () => { try { const list = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); return Array.isArray(list) ? list.filter(item => item && item.variantId && item.qty > 0) : []; } catch { return []; } };

/** Parses "/shop?cat=Phones&q=iphone" -> { path: ['shop'], params: { cat, q } } */
export function parseLocation(pathname = window.location.pathname, search = window.location.search) {
  return { path: pathname.split('/').filter(Boolean).map(decodeURIComponent), params: Object.fromEntries(new URLSearchParams(search)) };
}
export const href = (path = '', params) => {
  const query = params ? new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString() : '';
  return `/${path}${query ? `?${query}` : ''}`;
};

export function StoreProvider({ children }) {
  const location = useLocation();
  const route = useMemo(() => parseLocation(location.pathname, location.search), [location.pathname, location.search]);
  const [state, setState] = useState({ loading: true });
  const [cart, setCart] = useState(readCart);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [location.pathname, location.search]);
  const load = useCallback(() => api.public.catalogue().then(data => setState({ data }), () => setState(current => current.data ? current : { failed: true })), []);
  useEffect(() => { load(); const timer = setInterval(load, 120000); return () => clearInterval(timer); }, [load]);
  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* private mode: the basket just will not persist */ } }, [cart]);

  const shop = state.data?.shop || { name: 'DMobile', tagline: '', logo: '/logo.jpeg', whatsapp: '+94 78 284 6006', phone: '', address: 'DMobile shop location', mapsUrl: 'https://maps.app.goo.gl/VvGib5egPQe6vf81A' };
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
