import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowCounterClockwise, Bell, BellSlash, CheckCircle, Package, Receipt, Warning, WhatsappLogo, Wrench, X } from '@phosphor-icons/react';
import { cx, field } from '../ui';

const KINDS = {
  low_stock: [Package, 'bg-[#ffdcc3]/60 text-[#7a3a00]'],
  out_of_stock: [Package, 'bg-[#ffd9d4]/70 text-[#8a1111]'],
  refund: [ArrowCounterClockwise, 'bg-[#ffdcc3]/60 text-[#7a3a00]'],
  sale: [Receipt, 'bg-[#c5ffc8]/60 text-[#004418]'],
  repair_new: [Wrench, 'bg-[#dce9ff]/60 text-[#174978]'],
  repair_status: [Wrench, 'bg-[#dce9ff]/60 text-[#174978]'],
  repair_ready: [CheckCircle, 'bg-[#c5ffc8]/60 text-[#004418]'],
  repair_due: [Warning, 'bg-[#fff0c8]/70 text-[#684f00]'],
  repair_overdue: [Warning, 'bg-[#ffd9d4]/70 text-[#8a1111]'],
  whatsapp: [WhatsappLogo, 'bg-[#c5ffc8]/60 text-[#004418]'],
};

export function timeAgo(value, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - new Date(value).getTime()) / 1000));
  if (seconds < 45) return 'Just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

/** Dropdown list of notifications, anchored beside the sidebar (or above the bottom bar on phones). */
export default function NotificationPanel({ open, onClose, anchorRef, items, unread, onOpenItem, onReadAll, lowLimit, canEdit, onSaveLimit }) {
  const ref = useRef(null);
  const [limit, setLimit] = useState(String(lowLimit));
  const [filter, setFilter] = useState('all');
  useEffect(() => setLimit(String(lowLimit)), [lowLimit]);
  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!ref.current?.contains(event.target) && !event.target.closest?.('[data-notification-toggle]')) onClose(); };
    const escape = event => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open, onClose]);
  if (!open) return null;

  const shown = filter === 'unread' ? items.filter(item => !item.read) : items;
  const dirty = Number(limit) !== lowLimit && limit !== '' && Number(limit) >= 0;
  const rect = anchorRef?.current?.getBoundingClientRect();
  const style = rect ? { top: rect.bottom + 10, right: Math.max(12, window.innerWidth - rect.right) } : { top: 64, right: 12 };

  return createPortal(
    <div ref={ref} role="dialog" aria-label="Notifications" style={window.innerWidth > 720 ? style : { top: style.top }}
      className="fixed z-[60] flex max-h-[min(640px,calc(100dvh-100px))] w-[400px] origin-top-right animate-pop flex-col overflow-hidden rounded-[14px] border border-[#cbc7c5] bg-white shadow-pop max-[720px]:!inset-x-2 max-[720px]:w-auto">
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div><h2 className="text-[14px] font-bold">Notifications</h2><p className="text-[11px] text-muted">{unread ? `${unread} unread` : 'You are all caught up'}</p></div>
        <div className="flex items-center gap-1">
          <button onClick={onReadAll} disabled={!unread} className="rounded-md px-2 py-1.5 text-[11px] font-normal text-gold-dark transition enabled:hover:bg-soft disabled:opacity-40">Mark all read</button>
          <button onClick={onClose} aria-label="Close notifications" className="grid size-7 place-items-center rounded-md transition hover:bg-soft"><X size={14} /></button>
        </div>
      </header>
      <div className="flex gap-1.5 border-b border-line px-4 py-2" role="tablist">
        {[['all', 'All'], ['unread', 'Unread']].map(([key, label]) => <button key={key} role="tab" aria-selected={filter === key} onClick={() => setFilter(key)}
          className={cx('rounded-full px-3 py-1 text-[11px] font-normal transition', filter === key ? 'bg-ink text-white' : 'text-muted hover:bg-soft')}>{label}</button>)}
      </div>
      <ul className="min-h-[120px] flex-1 overflow-y-auto">
        {shown.length === 0
          ? <li className="grid place-items-center gap-1.5 px-4 py-10 text-center text-muted"><BellSlash size={28} className="text-[#a9a5a3]" /><b className="text-[13px] text-ink">{filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}</b><span className="text-[12px]">Low stock, new sales and repair updates show up here.</span></li>
          : shown.map(item => {
            const [Icon, tone] = KINDS[item.type] || [Bell, 'bg-soft text-ink'];
            return <li key={item.id}><button onClick={() => onOpenItem(item)} className={cx('flex w-full items-start gap-3 border-b border-[#efecec] px-4 py-3 text-left transition hover:bg-soft', !item.read && 'bg-[#fffbf0]')}>
              <span className={cx('mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg', tone)}><Icon size={17} /></span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className={cx('text-[12px] leading-[18px]', item.read ? 'font-medium' : 'font-normal')}>{item.title}</b>
                {item.body && <small className="text-[11px] leading-4 text-muted">{item.body}</small>}
                <small className="text-[10px] text-[#8b8887]">{timeAgo(item.createdAt)}</small>
              </span>
              {!item.read && <i aria-label="Unread" className="mt-2 size-2 shrink-0 rounded-full bg-gold" />}
            </button></li>;
          })}
      </ul>
      <footer className="flex items-center justify-between gap-3 border-t border-line bg-soft/60 px-4 py-2.5 text-[11px] text-muted">
        <span>Low-stock alert at</span>
        {canEdit
          ? <span className="flex items-center gap-1.5">
            <input type="number" min="0" max="1000" value={limit} onChange={event => setLimit(event.target.value)} aria-label="Low stock alert level" className={cx(field, '!h-8 !w-16 text-center')} />
            <span>units or fewer</span>
            <button onClick={() => onSaveLimit(Number(limit))} disabled={!dirty} className="h-8 rounded-lg bg-ink px-3 text-[11px] font-bold text-white transition enabled:active:scale-95 disabled:opacity-40">Save</button>
          </span>
          : <b className="text-ink">{lowLimit} units or fewer</b>}
      </footer>
    </div>,
    document.body);
}
