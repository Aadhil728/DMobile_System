import { useEffect, useState } from 'react';

// Clean URLs (History API) without a router library.
//   /                 the public website         /shop, /product/<id>, /cart, /checkout, /track, /repair, /about, /receipt/<token>
//   /admin/<page>     the staff app              dashboard, pos, sales, orders, products, repairs, settings
// Every same-site <a href="/..."> is turned into a client-side navigation by installRouter(), so no page reloads.

const EVENT = 'dmobile:navigate';

export function navigate(to, { replace = false } = {}) {
  const url = new URL(to, window.location.origin);
  const next = url.pathname + url.search + url.hash;
  if (next !== window.location.pathname + window.location.search + window.location.hash) window.history[replace ? 'replaceState' : 'pushState'](null, '', next);
  window.dispatchEvent(new Event(EVENT));
}

export function useLocation() {
  const read = () => ({ pathname: window.location.pathname, search: window.location.search });
  const [location, setLocation] = useState(read);
  useEffect(() => {
    const sync = () => setLocation(current => { const next = read(); return next.pathname === current.pathname && next.search === current.search ? current : next; });
    window.addEventListener('popstate', sync);
    window.addEventListener(EVENT, sync);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener(EVENT, sync); };
  }, []);
  return location;
}

const STAFF_PAGES = ['dashboard', 'pos', 'sales', 'orders', 'products', 'repairs', 'settings'];

/** Old links looked like /#/dashboard, /#/store/shop?cat=x, /#/order. Rewrite them to the clean address once, before anything renders. */
function migrateLegacyHash() {
  const hash = window.location.hash;
  if (!hash.startsWith('#/')) return;
  const [rawPath, query = ''] = hash.slice(2).split('?');
  const parts = rawPath.split('/').filter(Boolean);
  let target = null;
  if (parts[0] === 'order') target = '/shop';
  else if (parts[0] === 'store') { parts.shift(); target = `/${parts.map((part, index) => index === 0 && part === 'p' ? 'product' : part).join('/')}`; }
  else if (STAFF_PAGES.includes(parts[0])) target = `/admin/${parts[0]}`;
  if (target) window.history.replaceState(null, '', target + (query ? `?${query}` : ''));
}

function interceptLinks(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest?.('a[href]');
  if (!link || link.target || link.hasAttribute('download') || link.getAttribute('aria-disabled') === 'true') return;
  const url = new URL(link.href, window.location.href);
  if (url.origin !== window.location.origin) return;                                   // external (wa.me, maps, tel:)
  if (/^\/(api|uploads)\//.test(url.pathname) || /\.[a-z0-9]+$/i.test(url.pathname)) return;   // files and the API are normal downloads
  event.preventDefault();
  navigate(url.pathname + url.search + url.hash);
}

export function installRouter() {
  migrateLegacyHash();
  document.addEventListener('click', interceptLinks);
}
