import React from 'react';
import { StoreProvider, useStore } from './StoreContext';
import { Footer, Header } from './parts';
import { About, Home, Shop } from './pages';
import ProductPage from './ProductPage';
import { Cart, Checkout } from './Checkout';
import Track from './Track';
import Repair from './Repair';
import PublicReceipt from './PublicReceipt';
import { useLocation } from '../router';

function Routes() {
  const { route } = useStore();
  const [page, id] = route.path;
  const view = page === 'shop' ? <Shop />
    : page === 'product' ? <ProductPage id={id} />
    : page === 'cart' ? <Cart />
    : page === 'checkout' ? <Checkout />
    : page === 'track' ? <Track />
    : page === 'repair' ? <Repair />
    : page === 'about' ? <About />
    : <Home />;
  return <div className="store-root flex min-h-dvh flex-col bg-white font-sans text-[14px] font-normal leading-5 text-ink"><Header /><main className="flex-1 pb-6 min-[720px]:pb-8">{view}</main><Footer /></div>;
}

/** The shop's public website (/). No login. Staff use the rest of the app. */
export default function StoreApp() {
  const { pathname } = useLocation();
  const receipt = pathname.match(/^\/receipt\/([^/]+)\/?$/);
  if (receipt) return <PublicReceipt token={decodeURIComponent(receipt[1])} />;
  return <StoreProvider><Routes /></StoreProvider>;
}
