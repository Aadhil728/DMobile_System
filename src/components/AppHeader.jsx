import React, { useEffect, useRef, useState } from 'react';
import { ArrowClockwise, SignOut } from '@phosphor-icons/react';
import NotificationBell from './NotificationBell';
import { useAccount } from '../utils/account';
import { useShop } from '../utils/shop';
import { usePwa } from '../utils/pwa';

/** Fixed top bar shown on every staff page: shop logo (phones), notifications and the signed-in person. */
export default function AppHeader() {
  const shop = useShop();
  const { user, roleName, onLogout } = useAccount();
  const { refresh } = usePwa();
  const askRefresh = () => { if (window.confirm('Refresh DMobile now? Any unsaved sale or form changes will be lost.')) refresh(); };
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = event => { if (!ref.current?.contains(event.target)) setOpen(false); };
    const key = event => event.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  const initials = (user?.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <div className="sticky top-0 z-30 -mx-3.5 flex items-center justify-between gap-3 border-b border-ios-line/30 bg-ios-surface/85 px-3.5 py-2 backdrop-blur-xl max-[720px]:pt-[max(8px,env(safe-area-inset-top))] min-[721px]:-mx-8 min-[721px]:px-8">
    <a href="/admin/dashboard" className="flex min-w-0 items-center gap-2 min-[721px]:invisible" aria-label={`${shop.name} home`}>
      <img src={shop.logo} alt="" className="size-9 shrink-0 rounded-lg bg-white object-contain" />
      <span className="flex min-w-0 flex-col leading-none"><b className="truncate text-[16px] font-bold tracking-[-.1px] text-ios-text">{shop.name}</b>{shop.tagline && <small className="mt-0.5 truncate text-[11px] text-ios-sub">{shop.tagline}</small>}</span>
    </a>
    <div className="flex items-center gap-2">
      <NotificationBell buttonClass="!size-9 !border-ios-line/40 !bg-ios-card shadow-sm" />
      <button type="button" onClick={askRefresh} aria-label="Refresh application" title="Refresh application" className="grid size-9 place-items-center rounded-full border border-ios-line/40 bg-ios-card text-ios-text shadow-sm transition active:scale-95 min-[721px]:hidden"><ArrowClockwise size={18} /></button>
      <div ref={ref} className="relative">
        <button type="button" onClick={() => setOpen(value => !value)} aria-label={`Account: ${user?.name || ''}`} aria-expanded={open} title={user?.name}
          className="grid size-9 place-items-center rounded-full bg-ios-primary text-[13px] font-semibold text-white shadow-sm transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ios-primary">{initials}</button>
        {open && <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-[230px] animate-pop rounded-[14px] border border-ios-line/40 bg-ios-card p-2 shadow-pop">
          <div className="flex items-center gap-2 border-b border-ios-line/30 px-2 pb-2.5 pt-1.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ios-primary text-[14px] font-semibold text-white">{initials}</span>
            <span className="flex min-w-0 flex-col"><b className="truncate text-[14px] font-semibold text-ios-text">{user?.name}</b><small className="truncate text-[12px] text-ios-sub">{roleName}</small></span>
          </div>
          <button type="button" onClick={() => { setOpen(false); onLogout?.(); }} className="mt-1 flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-[14px] text-ios-bad transition hover:bg-ios-bad/10"><SignOut size={18} /> Sign out</button>
        </div>}
      </div>
    </div>
  </div>;
}
