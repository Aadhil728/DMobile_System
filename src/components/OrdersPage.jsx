import React, { useMemo, useState } from 'react';
import { ArrowCounterClockwise, Check, Copy, Eye, Link as LinkIcon, PencilSimple, Plus, ShoppingCart, Storefront, Truck, WhatsappLogo, X } from '@phosphor-icons/react';
import DataTable, { CellCopy, Empty, Panel, RowActions, Td, Tr } from './DataTable';
import { Page, PageHeader, Kpi, KpiGrid } from './Page';
import { Pagination, SearchBox, Toolbar } from './TableToolbar';
import { Backdrop, Dialog } from './Modal';
import Thumb from './Thumb';
import { money } from '../utils/money';
import { orderMessage, waLink } from '../utils/whatsapp';
import { btnPrimary, btnSecondary, cx, eyebrow, field, iconAction, iconBtn } from '../ui';

export const STATUS = {
  new: ['New', 'bg-[#fff0c8]/60 text-[#6b4a00]'],
  confirmed: ['Confirmed', 'bg-[#dce9ff]/60 text-[#0b3a7a]'],
  ready: ['Ready', 'bg-[#c5ffc8]/50 text-[#004418]'],
  completed: ['Completed', 'bg-[#eee]/70 text-[#333]'],
  cancelled: ['Cancelled', 'bg-[#ffd9d4]/60 text-[#8a1111]'],
};
const Pill = ({ status }) => <span className={cx('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[.04em]', STATUS[status][1])}>{STATUS[status][0]}</span>;
const when = value => new Date(value).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const TABS = [['active', 'Open'], ['new', 'New'], ['confirmed', 'Confirmed'], ['ready', 'Ready'], ['completed', 'Completed'], ['cancelled', 'Cancelled'], ['all', 'All']];
const OPEN = ['new', 'confirmed', 'ready'];

/** The next step for each status: [label, status to set | 'pay'] */
const NEXT = { new: ['Confirm & reserve', 'confirmed'], confirmed: [order => order.fulfilment === 'delivery' ? 'Mark out for delivery' : 'Mark ready for pickup', 'ready'], ready: ['Take payment', 'pay'] };
const SHORT = { 'Confirm & reserve': 'Confirm', 'Mark out for delivery': 'Out for delivery', 'Mark ready for pickup': 'Ready' };
const nextLabel = order => { const next = NEXT[order.status]; return next ? (typeof next[0] === 'function' ? next[0](order) : next[0]) : null; };

function OrderDetail({ order, shopName, canEdit, onClose, onEdit, onStatus, onPay }) {
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const open = OPEN.includes(order.status);
  const next = NEXT[order.status];
  const message = waLink(order.phone, orderMessage(order, shopName, money));
  return <Backdrop z="z-50" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <Dialog role="dialog" aria-label={`Order #WA-${order.number}`} className="flex max-h-[calc(100dvh-32px)] w-[min(560px,100%)] flex-col overflow-hidden">
      <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0"><p className={eyebrow}>WhatsApp order</p><h2 className="my-[3px] flex flex-wrap items-center gap-2 text-[19px] font-bold">#WA-{order.number} <Pill status={order.status} /></h2><p className="text-[12px] text-muted">{when(order.createdAt)} · {order.source === 'link' ? 'From the order link' : `Logged by ${order.createdBy || 'staff'}`}</p></div>
        <button className={iconBtn} onClick={onClose} aria-label="Close"><X /></button>
      </header>
      <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-5">
        <section className="grid grid-cols-2 gap-3 text-[12px] max-[520px]:grid-cols-1">
          <div><span className="text-[11px] text-muted">Customer</span><b className="block font-normal">{order.customer}</b><a className="text-[12px] text-gold-dark underline-offset-2 hover:underline" href={message} target="_blank" rel="noreferrer">{order.phone}</a></div>
          <div><span className="text-[11px] text-muted">{order.fulfilment === 'delivery' ? 'Delivery' : 'Pickup'}</span><b className="block font-normal">{order.fulfilment === 'delivery' ? order.address || '-' : 'Collect from the shop'}</b>{order.fulfilment === 'delivery' && order.deliveryFee > 0 && <span className="text-[12px] text-muted">Delivery fee {money.format(order.deliveryFee)} (collected separately)</span>}</div>
          {order.notes && <div className="col-span-2 max-[520px]:col-span-1"><span className="text-[11px] text-muted">Notes</span><p>{order.notes}</p></div>}
          {order.status === 'cancelled' && order.cancelReason && <div className="col-span-2 max-[520px]:col-span-1"><span className="text-[11px] text-muted">Cancelled because</span><p>{order.cancelReason}</p></div>}
          {order.saleNumber && <div className="col-span-2 max-[520px]:col-span-1"><span className="text-[11px] text-muted">Paid at the POS</span><p>Sale #DM-{order.saleNumber}</p></div>}
        </section>
        <section className="rounded-[10px] border border-line">
          {order.items.map(item => <div key={item.id} className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-[#efecec] px-3 py-2.5 last:border-b-0">
            <Thumb src={item.imageUrl} name={item.name} />
            <span className="flex min-w-0 flex-col"><b className="truncate text-[12px] font-normal">{item.name}</b><small className="truncate text-[11px] text-muted">{item.label ? `${item.label} · ` : ''}{item.qty} × {money.format(item.price)}{item.tracked ? ' · IMEI picked at the POS' : ''}</small></span>
            <strong className="text-[12px] font-normal tabular-nums">{money.format(item.price * item.qty)}</strong>
          </div>)}
          <div className="flex items-center justify-between rounded-b-[10px] bg-soft px-3 py-2.5 text-[12px]"><span className="text-muted">Items total{order.status === 'confirmed' || order.status === 'ready' ? ' · stock is reserved' : ''}</span><b className="text-[15px] tabular-nums">{money.format(order.subtotal)}</b></div>
        </section>
        {cancelling && <div className="grid gap-2 rounded-[10px] border border-[#ffdcc3] bg-[#fff4ec] p-3">
          <label className="text-[12px]">Why is this order being cancelled? <small className="text-muted">optional, kept on the order</small>
            <input autoFocus className={cx(field, 'mt-1.5')} value={reason} onChange={event => setReason(event.target.value)} placeholder="Customer changed their mind, out of stock..." /></label>
          <div className="flex justify-end gap-2"><button className={btnSecondary} onClick={() => setCancelling(false)}>Keep order</button><button className={cx(btnPrimary, '!bg-danger')} onClick={() => onStatus(order, 'cancelled', reason.trim())}>Cancel order</button></div>
        </div>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-soft px-5 py-3">
        <div className="flex flex-wrap gap-2">
          <a className={btnSecondary} href={message} target="_blank" rel="noreferrer"><WhatsappLogo size={16} className="text-[#1f9d55]" /> Message on WhatsApp</a>
          {open && canEdit && <button className={btnSecondary} onClick={() => onEdit(order)}><PencilSimple /> Edit</button>}
          {open && !cancelling && <button className={cx(btnSecondary, '!text-danger')} onClick={() => setCancelling(true)}>Cancel</button>}
          {order.status === 'cancelled' && <button className={btnSecondary} onClick={() => onStatus(order, 'new')}><ArrowCounterClockwise /> Reopen</button>}
        </div>
        {next && <button className={btnPrimary} onClick={() => next[1] === 'pay' ? onPay(order) : onStatus(order, next[1])}>{next[1] === 'pay' ? <ShoppingCart /> : <Check weight="bold" />} {nextLabel(order)}</button>}
        {order.status === 'confirmed' && <button className={btnSecondary} onClick={() => onPay(order)}><ShoppingCart /> Take payment now</button>}
      </footer>
    </Dialog>
  </Backdrop>;
}

export default function OrdersPage({ orders, shop, canEdit, onNew, onEdit, onStatus, onPay, onNotice }) {
  const [tab, setTab] = useState('active');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [detailId, setDetailId] = useState(null);
  const detail = orders.find(order => order.id === detailId);

  const counts = useMemo(() => Object.fromEntries(['new', 'confirmed', 'ready', 'completed', 'cancelled'].map(key => [key, orders.filter(order => order.status === key).length])), [orders]);
  const openOrders = orders.filter(order => OPEN.includes(order.status));
  const today = new Date().toDateString();
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return orders.filter(order => (tab === 'all' || (tab === 'active' ? OPEN.includes(order.status) : order.status === tab))
      && (!needle || `${order.number} ${order.customer} ${order.phone} ${order.items.map(item => `${item.name} ${item.label}`).join(' ')}`.toLowerCase().includes(needle)));
  }, [orders, tab, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const link = `${window.location.origin}/`;
  const copy = async () => { try { await navigator.clipboard.writeText(link); onNotice('Order link copied'); } catch { onNotice(link); } };
  const act = (order, status, reason) => { onStatus(order, status, reason); };

  return <Page>
    <PageHeader eyebrow="Orders" title="WhatsApp orders" text="Orders from chats and your online shop. Confirmed orders keep their stock aside until paid at the POS.">
      <button className={btnPrimary} onClick={onNew} aria-label="Log an order" title="Log an order"><Plus weight="bold" /> <span className="max-[720px]:hidden">Log an order</span></button>
    </PageHeader>

    <KpiGrid>
      <Kpi label="New - to confirm" value={counts.new} note={counts.new ? 'Waiting for you' : 'All caught up'} icon={<WhatsappLogo />} alert={counts.new > 0} />
      <Kpi label="Stock reserved" value={counts.confirmed + counts.ready} note="Confirmed and ready orders" icon={<Storefront />} />
      <Kpi label="Orders today" value={orders.filter(order => new Date(order.createdAt).toDateString() === today).length} note="Logged or received" icon={<ShoppingCart />} />
      <Kpi label="Open value" value={money.format(openOrders.reduce((sum, order) => sum + order.subtotal, 0))} note={`${openOrders.length} open ${openOrders.length === 1 ? 'order' : 'orders'}`} icon={<Truck />} />
    </KpiGrid>

    <section className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line bg-white px-4 py-3" aria-label="Public order link">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-soft"><LinkIcon size={17} /></span>
      <div className="min-w-0 flex-1"><b className="block text-[13px] font-normal">Your online shop</b><span className="block truncate text-[12px] text-muted">{link}</span></div>
      <div className="flex flex-wrap gap-2">
        <button className={btnSecondary} onClick={copy} aria-label="Copy link" title="Copy link"><Copy /> <span className="max-[720px]:hidden">Copy link</span></button>
        <a className={btnSecondary} href={link} target="_blank" rel="noreferrer" aria-label="Open shop" title="Open shop"><LinkIcon /> <span className="max-[720px]:hidden">Open</span></a>
        <a className={btnSecondary} href={`https://wa.me/?text=${encodeURIComponent(`Order from ${shop.name} here: ${link}`)}`} target="_blank" rel="noreferrer" aria-label="Share on WhatsApp" title="Share on WhatsApp"><WhatsappLogo size={16} className="text-[#1f9d55]" /> <span className="max-[720px]:hidden">Share</span></a>
      </div>
    </section>

    <Panel title="Orders" text="Click an order to see everything, message the customer or move it along." count={`${filtered.length} ${filtered.length === 1 ? 'order' : 'orders'}`}>
      <DataTable label="WhatsApp orders" minWidth={900} cards={visible.length ? <ul className="flex flex-col border-t border-ink/[.08]">{visible.map(order => <li key={order.id} className="flex items-center gap-2.5 border-b border-ink/[.07] px-3.5 py-2.5 last:border-b-0">
          <button type="button" onClick={() => setDetailId(order.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" aria-label={`Open #WA-${order.number}`}>
            <Thumb size={38} src={order.items[0]?.imageUrl} name={order.items[0]?.name} />
            <span className="flex min-w-0 flex-col">
              <b className="truncate text-[12px] font-medium leading-[17px]">#WA-{order.number} <span className="font-normal text-muted">· {order.customer}</span></b>
              <small className="truncate text-[11px] leading-[15px] text-muted">{order.items[0]?.name || '-'}{order.items.length > 1 ? ` +${order.items.length - 1} more` : ''}</small>
              <small className="text-[10px] leading-[14px] text-[#8b8887]">{order.fulfilment === 'delivery' ? 'Delivery' : 'Pickup'} · {when(order.createdAt)}</small>
            </span>
          </button>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <Pill status={order.status} />
            <b className="text-[11px] font-medium tabular-nums">{money.format(order.subtotal)}</b>
          </span>
          <a className={cx(iconAction, '!size-7')} href={waLink(order.phone, orderMessage(order, shop.name, money))} target="_blank" rel="noreferrer" aria-label={`Message ${order.customer} on WhatsApp`} title="Message on WhatsApp"><WhatsappLogo className="text-[#1f9d55]" /></a>
        </li>)}</ul> : null} columns={[{ key: 'order', label: 'Order' }, { key: 'customer', label: 'Customer' }, { key: 'items', label: 'Items' }, { key: 'type', label: 'Type' }, { key: 'total', label: 'Total', align: 'right' }, { key: 'status', label: 'Status' }, { key: 'actions', label: 'Actions', align: 'right' }]}
        toolbar={<Toolbar>
          <SearchBox value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} onClear={() => { setSearch(''); setPage(1); }} placeholder="Search order no, customer, phone or product" />
          <div className="flex flex-wrap gap-1.5 max-[720px]:col-span-3 max-[720px]:flex-nowrap max-[720px]:overflow-x-auto max-[720px]:[scrollbar-width:none]" role="tablist" aria-label="Order status">
            {TABS.map(([key, label]) => <button key={key} role="tab" aria-selected={tab === key} onClick={() => { setTab(key); setPage(1); }} className={cx('rounded-full border px-3 py-[6px] text-[12px] transition active:scale-95', tab === key ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:bg-soft')}>{label}{key !== 'active' && key !== 'all' && counts[key] ? <span className="ml-1.5 opacity-70">{counts[key]}</span> : null}</button>)}
          </div>
        </Toolbar>}
        footer={<Pagination total={filtered.length} page={currentPage} pageCount={pageCount} pageSize={pageSize} onPage={setPage} onPageSize={size => { setPageSize(size); setPage(1); }} />}
        empty={visible.length === 0 ? <Empty icon={<WhatsappLogo size={28} />} title="No orders here" text={tab === 'active' ? 'New orders from chats or your order link will appear here.' : 'Try another tab or search.'} /> : null}>
        {visible.map(order => <Tr key={order.id} className="cursor-pointer" onClick={e => { if (!e.target.closest('button, a')) setDetailId(order.id); }}>
          <Td><b className="block whitespace-nowrap text-[11px] font-normal">#WA-{order.number}</b><small className="block text-[11px] text-muted">{when(order.createdAt)}</small></Td>
          <Td><CellCopy title={order.customer} sub={order.phone} /></Td>
          <Td><div className="flex items-center gap-2"><div className="flex -space-x-2">{order.items.slice(0, 3).map(item => <Thumb key={item.id} size={28} src={item.imageUrl} name={item.name} />)}</div><CellCopy title={order.items[0]?.name || '-'} sub={`${order.items.reduce((sum, item) => sum + item.qty, 0)} item${order.items.reduce((sum, item) => sum + item.qty, 0) === 1 ? '' : 's'}${order.items.length > 1 ? ` · +${order.items.length - 1} more` : ''}`} /></div></Td>
          <Td><span className="inline-flex items-center gap-1.5 text-[12px]">{order.fulfilment === 'delivery' ? <><Truck size={14} /> Delivery</> : <><Storefront size={14} /> Pickup</>}</span></Td>
          <Td right>{money.format(order.subtotal)}</Td>
          <Td><Pill status={order.status} /></Td>
          <Td right><RowActions>
            {NEXT[order.status] && <button className="h-8 whitespace-nowrap rounded-lg bg-ink px-3 text-[11px] text-white transition hover:bg-[#292b2e] active:scale-95" onClick={() => NEXT[order.status][1] === 'pay' ? onPay(order) : act(order, NEXT[order.status][1])}>{SHORT[nextLabel(order)] || nextLabel(order)}</button>}
            <a className={iconAction} href={waLink(order.phone, orderMessage(order, shop.name, money))} target="_blank" rel="noreferrer" aria-label={`Message ${order.customer} on WhatsApp`} title="Message on WhatsApp"><WhatsappLogo className="text-[#1f9d55]" /></a>
            <button className={iconAction} onClick={() => setDetailId(order.id)} aria-label={`Open #WA-${order.number}`} title="View details"><Eye /></button>
          </RowActions></Td>
        </Tr>)}
      </DataTable>
    </Panel>

    {detail && <OrderDetail order={detail} shopName={shop.name} canEdit={canEdit} onClose={() => setDetailId(null)} onEdit={order => { setDetailId(null); onEdit(order); }}
      onStatus={(order, status, reason) => { act(order, status, reason); setDetailId(null); }} onPay={order => { setDetailId(null); onPay(order); }} />}
  </Page>;
}
