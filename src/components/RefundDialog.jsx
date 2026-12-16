import React, { useMemo, useState } from 'react';
import { ArrowCounterClockwise, Minus, Plus, X } from '@phosphor-icons/react';
import { Backdrop, Dialog } from './Modal';
import { Segmented } from './Cards';
import SearchableSelect from './SearchableSelect';
import { api } from '../api';
import { money } from '../utils/money';
import { btnPrimary, btnSecondary, cx, field, fieldLabel, iconBtn } from '../ui';

const REASONS = ['Faulty / defective', 'Customer changed mind', 'Wrong item sold', 'Price correction', 'Other'];
const round = value => Math.round(value * 100) / 100;

/** Refund some or all of a sale. Lists only what has not been returned yet. */
export default function RefundDialog({ sale, onClose, onDone }) {
  const lines = useMemo(() => sale.items.map(item => ({ ...item, left: item.qty - (item.returned || 0) })), [sale]);
  const [qty, setQty] = useState({});
  const [method, setMethod] = useState(sale.cash > 0 && sale.card === 0 ? 'Cash' : 'Card');
  const [reasonKind, setReasonKind] = useState('');
  const [reasonText, setReasonText] = useState('');
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const ratio = sale.subtotal > 0 ? sale.total / sale.subtotal : 1;
  const chosen = lines.filter(line => (qty[line.itemId] || 0) > 0);
  const everythingBack = lines.every(line => (qty[line.itemId] || 0) === line.left);
  const amount = everythingBack && chosen.length ? round(sale.total - (sale.refunded || 0))
    : round(chosen.reduce((sum, line) => sum + round(line.price * line.qty * ratio * (qty[line.itemId] / line.qty)), 0));
  const reason = reasonKind === 'Other' ? reasonText.trim() : reasonKind;
  const ready = chosen.length > 0 && reason.length >= 2 && !busy;

  const step = (line, delta) => setQty(current => ({ ...current, [line.itemId]: Math.min(line.left, Math.max(0, (current[line.itemId] || 0) + delta)) }));
  const all = () => setQty(Object.fromEntries(lines.map(line => [line.itemId, line.left])));

  const submit = async event => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true); setError('');
    try {
      const result = await api.sales.refund(sale.id, { items: chosen.map(line => ({ itemId: line.itemId, qty: qty[line.itemId] })), method, reason, restock });
      onDone(result);
    } catch (problem) { setError(problem.message); setBusy(false); }
  };

  return <Backdrop z="z-50" onMouseDown={event => event.target === event.currentTarget && !busy && onClose()}>
    <Dialog as="form" onSubmit={submit} role="dialog" aria-label={`Refund sale #DM-${sale.id}`} className="flex max-h-[calc(100dvh-32px)] w-[min(560px,100%)] flex-col overflow-hidden">
      <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#ffdcc3]/60 text-[#7a3a00]"><ArrowCounterClockwise size={18} /></span>
          <div><h2 className="text-[16px] font-bold leading-5">Refund sale #DM-{sale.id}</h2><p className="text-[12px] text-muted">Choose what the customer is returning.</p></div>
        </div>
        <button type="button" className={iconBtn} onClick={onClose} aria-label="Close"><X /></button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">Items</span><button type="button" onClick={all} className="text-[12px] font-medium text-gold-dark hover:underline">Return everything left</button></div>
          <ul className="overflow-hidden rounded-[10px] border border-line">
            {lines.map(line => <li key={line.itemId} className={cx('flex items-center gap-3 border-b border-line px-3 py-2.5 last:border-b-0', line.left === 0 && 'bg-soft opacity-60')}>
              <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[12.5px] font-normal">{line.name}</b>
                <small className="truncate text-[11px] text-muted">{line.label ? `${line.label} · ` : ''}{money.format(line.price)} each · sold {line.qty}{line.returned ? ` · ${line.returned} already returned` : ''}</small></span>
              {line.left === 0 ? <small className="text-[11px] text-muted">Fully returned</small>
                : <span className="flex items-center overflow-hidden rounded-lg border border-line">
                  <button type="button" onClick={() => step(line, -1)} disabled={!(qty[line.itemId] > 0)} aria-label={`Return one fewer ${line.name}`} className="grid h-8 w-8 place-items-center bg-soft transition hover:enabled:bg-[#ebe7e5] disabled:opacity-40"><Minus size={12} weight="bold" /></button>
                  <span className="min-w-8 text-center text-[13px] tabular-nums" aria-label={`Quantity to return of ${line.name}`}>{qty[line.itemId] || 0}</span>
                  <button type="button" onClick={() => step(line, 1)} disabled={(qty[line.itemId] || 0) >= line.left} aria-label={`Return one more ${line.name}`} className="grid h-8 w-8 place-items-center bg-soft transition hover:enabled:bg-[#ebe7e5] disabled:opacity-40"><Plus size={12} weight="bold" /></button>
                </span>}
            </li>)}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-3 max-[520px]:grid-cols-1">
          <div className={fieldLabel}><span>Refund to</span><Segmented wide label="Refund method" value={method} onChange={setMethod} options={[{ value: 'Card', label: 'Card' }, { value: 'Cash', label: 'Cash' }]} /></div>
          <label className={fieldLabel}>Reason
            <SearchableSelect value={reasonKind} onChange={event => setReasonKind(event.target.value)} options={REASONS} placeholder="Select a reason" searchPlaceholder="Search reasons..." ariaLabel="Reason for refund" />
          </label>
          {reasonKind === 'Other' && <label className={cx(fieldLabel, 'col-span-2 max-[520px]:col-span-1')}>Describe the reason<input className={field} value={reasonText} onChange={event => setReasonText(event.target.value)} maxLength={300} placeholder="What happened?" autoFocus /></label>}
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-line px-3 py-2.5 text-[12.5px]">
          <input type="checkbox" checked={restock} onChange={event => setRestock(event.target.checked)} className="mt-0.5 size-4 accent-[#111315]" />
          <span><b className="font-medium">Put the items back in stock</b><small className="block text-[11.5px] text-muted">Untick for faulty or damaged items that cannot be resold.</small></span>
        </label>
        {error && <p className="rounded-lg bg-[#ffe9e5] px-3 py-2.5 text-[12.5px] text-[#8a1111]" role="alert">{error}</p>}
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-line bg-soft/60 px-5 py-3.5">
        <div className="flex flex-col"><small className="text-[11px] text-muted">Refund amount</small><b className="text-[19px] tabular-nums">{money.format(amount)}</b></div>
        <div className="flex gap-2"><button type="button" className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button><button className={btnPrimary} disabled={!ready}><ArrowCounterClockwise /> {busy ? 'Refunding…' : 'Refund'}</button></div>
      </footer>
    </Dialog>
  </Backdrop>;
}
