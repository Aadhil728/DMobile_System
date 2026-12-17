import React, { useState } from 'react';
import { ArrowClockwise, CaretLeft, CaretRight, DotsThreeCircle, DownloadSimple, Export, Gear, Package, Receipt, ShoppingCart, SignOut, SquaresFour, Wrench, WhatsappLogo } from '@phosphor-icons/react';
import Brand from './Brand';
import { Backdrop, Dialog } from './Modal';
import { usePwa } from '../utils/pwa';
import { cx } from '../ui';

const roleLabel = role => ({ admin: 'Store administrator', manager: 'Manager', cashier: 'Cashier', technician: 'Technician' }[role] || role);

function Nav({ icon, text, active, badge, expanded, onClick }) {
  return <button title={text} aria-label={text} onClick={onClick}
    className={cx('relative flex items-center gap-[7px] rounded-lg text-[12px] font-medium transition duration-150 active:scale-95 [&_svg]:size-[19px] [&_svg]:shrink-0',
      expanded ? 'min-h-[38px] px-2.5 max-[720px]:w-full max-[720px]:justify-center max-[720px]:px-0' : 'mx-auto min-h-[38px] w-10 justify-center max-[720px]:w-full',
      active ? 'bg-ink text-white shadow-[0_2px_5px_rgba(17,19,21,.12)]' : 'text-[#4a4b4c] hover:bg-soft hover:text-ink')}>
    {icon}{expanded && <span className="max-[720px]:hidden">{text}</span>}
    {badge && <i className={cx('absolute rounded-full bg-gold px-[5px] py-0.5 text-[9px] font-normal not-italic text-[#1a1200]', expanded ? 'right-2 top-[9px]' : '-right-px top-0.5 origin-top-right scale-90')}>{badge}</i>}
  </button>;
}

/** Phone bottom bar item: icon over label, filled icon when active (frosted iOS tab bar). */
function Tab({ icon: Icon, text, active, badge, onClick }) {
  return <button onClick={onClick} aria-label={text} aria-current={active ? 'page' : undefined}
    className={cx('relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-lg transition active:scale-95', active ? 'text-ink' : 'text-[#7b7e84]')}>
    <Icon size={23} weight={active ? 'fill' : 'regular'} />
    <span className="text-[11px] font-medium leading-none">{text}</span>
    {badge && <i className="absolute right-[22%] top-1 rounded-full bg-gold px-[5px] py-0.5 text-[9px] not-italic leading-none text-[#1a1200]">{badge}</i>}
  </button>;
}

const TAB_LABEL = { dashboard: 'Home', pos: 'POS', sales: 'Sales', products: 'Stock', repairs: 'Repairs' };
const PAGES = [['dashboard', 'Dashboard', SquaresFour], ['pos', 'POS register', ShoppingCart], ['sales', 'Sales & reports', Receipt], ['products', 'Products', Package], ['repairs', 'Repairs', Wrench]];

/** Phones: the bottom bar has no room for Settings, install and sign out, so they live in this sheet. */
function MoreSheet({ user, page, setPage, onLogout, newOrders, onClose }) {
  const pwa = usePwa();
  const go = key => { setPage(key); onClose(); };
  const row = 'flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] transition active:bg-soft';
  return <Backdrop className="!place-items-end !p-0" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <Dialog role="dialog" aria-label="More" className="w-full animate-sheet !rounded-b-none pb-[calc(12px+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-[14px] font-bold text-white">{(user.name || '?')[0].toUpperCase()}</span>
        <span className="flex min-w-0 flex-col"><b className="truncate text-[14px]">{user.name}</b><small className="text-[12px] text-muted">{roleLabel(user.role)}</small></span>
      </div>
      <div className="flex flex-col p-2">
        {user.role !== 'technician' && <button className={cx(row, page === 'orders' && 'bg-soft')} onClick={() => go('orders')}><WhatsappLogo size={20} /> WhatsApp orders{newOrders > 0 && <i className="ml-auto rounded-full bg-gold px-2 py-0.5 text-[11px] not-italic text-[#1a1200]">{newOrders}</i>}</button>}
        {(user.role === 'admin' || user.role === 'manager') && <button className={cx(row, page === 'settings' && 'bg-soft')} onClick={() => go('settings')}><Gear size={20} /> Settings</button>}
        <button className={row} onClick={() => { if (window.confirm('Refresh DMobile now? Any unsaved sale or form changes will be lost.')) pwa.refresh(); }}><ArrowClockwise size={20} /> Refresh application</button>
        {pwa.canInstall && <button className={row} onClick={() => { pwa.install(); onClose(); }}><DownloadSimple size={20} /> Install DMobile on this device</button>}
        {pwa.ios && <p className="flex items-start gap-3 px-3 py-2.5 text-[12px] leading-[18px] text-muted"><Export size={20} className="shrink-0 text-ink" /><span>To install on iPhone or iPad: tap <b className="text-ink">Share</b> in Safari, then <b className="text-ink">Add to Home Screen</b>.</span></p>}
        <button className={cx(row, 'text-danger')} onClick={() => { onClose(); onLogout(); }}><SignOut size={20} /> Sign out</button>
      </div>
    </Dialog>
  </Backdrop>;
}

export default function Sidebar({ user, page, setPage, expanded, setExpanded, onLogout, newOrders = 0 }) {
  const pwa = usePwa();
  const [more, setMore] = useState(false);
  return <><aside className={cx('sticky top-0 z-40 flex h-dvh shrink-0 flex-col justify-between border-r border-ink/10 bg-white/70 p-2 backdrop-blur-[22px] backdrop-saturate-[1.8] transition-[width] duration-200',
    expanded ? 'w-[220px]' : 'w-[76px]', 'max-[720px]:fixed max-[720px]:inset-x-0 max-[720px]:bottom-0 max-[720px]:top-auto max-[720px]:h-[calc(60px+env(safe-area-inset-bottom))] max-[720px]:w-full max-[720px]:flex-row max-[720px]:border-r-0 max-[720px]:border-t max-[720px]:border-line max-[720px]:bg-white/85 max-[720px]:px-2 max-[720px]:py-1 max-[720px]:pb-[env(safe-area-inset-bottom)] max-[720px]:backdrop-blur-xl')}>
    <div className="flex flex-col gap-[3px] max-[720px]:w-full">
      <div className={cx('relative mb-1.5 flex h-12 items-center border-b border-line px-px pb-2 max-[720px]:hidden', expanded ? 'justify-start' : 'justify-center')}>
        <Brand size={expanded ? 'sm' : 'mark'} />
        <button className="absolute -right-5 top-1 z-10 grid size-6 place-items-center rounded-md border border-[#c9c6c5] bg-white text-ink shadow-[0_2px_6px_rgba(17,19,21,.12)] [&_svg]:size-2.5" onClick={() => setExpanded(!expanded)} aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}>{expanded ? <CaretLeft weight="bold" /> : <CaretRight weight="bold" />}</button>
      </div>
      <nav aria-label="Primary navigation" className="hidden w-full grid-cols-6 items-center max-[720px]:grid">
        {PAGES.map(([key, , Icon]) => <Tab key={key} icon={Icon} text={TAB_LABEL[key]} active={page === key} onClick={() => setPage(key)} />)}
        <Tab icon={DotsThreeCircle} text="More" active={page === 'settings' || page === 'orders'} badge={newOrders > 0 ? String(newOrders) : undefined} onClick={() => setMore(true)} />
      </nav>
      <nav aria-label="Main navigation" className="flex flex-col gap-[3px] max-[720px]:hidden">
        {PAGES.map(([key, text, Icon]) => <Nav key={key} icon={<Icon />} text={text} active={page === key} expanded={expanded} onClick={() => setPage(key)} />)}
        {user.role !== 'technician' && <span className="contents"><Nav icon={<WhatsappLogo />} text="WhatsApp orders" badge={newOrders > 0 ? String(newOrders) : undefined} active={page === 'orders'} expanded={expanded} onClick={() => setPage('orders')} /></span>}
      </nav>
    </div>
    <div className="flex flex-col gap-[3px] max-[720px]:hidden">
      <Nav icon={<ArrowClockwise />} text="Refresh application" expanded={expanded} onClick={() => { if (window.confirm('Refresh DMobile now? Any unsaved sale or form changes will be lost.')) pwa.refresh(); }} />
      {pwa.canInstall && <Nav icon={<DownloadSimple />} text="Install app" expanded={expanded} onClick={pwa.install} />}
      {(user.role === 'admin' || user.role === 'manager') && <Nav icon={<Gear />} text="Settings" active={page === 'settings'} expanded={expanded} onClick={() => setPage('settings')} />}
      <div className={cx('mt-1 flex min-h-[42px] items-center gap-2 border-t border-line px-[5px] py-1', !expanded && 'justify-center px-0')}>
        {expanded && <span className="grid size-[27px] shrink-0 place-items-center rounded-full bg-ink text-[10px] font-bold text-white">{(user.name || '?')[0].toUpperCase()}</span>}
        {expanded && <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[11px] leading-4">{user.name}</b><small className="whitespace-nowrap text-[10px] leading-[13px] text-muted">{roleLabel(user.role)}</small></span>}
        <button className={cx('grid shrink-0 place-items-center rounded-md text-[#4a4b4c] transition hover:bg-[#ffdad5] hover:text-danger [&_svg]:size-4', expanded ? 'size-[27px]' : 'size-9')} onClick={onLogout} aria-label="Sign out" title="Sign out"><SignOut /></button>
      </div>
    </div>
  </aside>{more && <MoreSheet user={user} page={page} setPage={setPage} onLogout={onLogout} newOrders={newOrders} onClose={() => setMore(false)} />}</>;
}
