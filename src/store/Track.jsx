import React, { useEffect, useState } from 'react';
import { Check, MagnifyingGlass, Warning } from '@phosphor-icons/react';
import { api } from '../api';
import { useStore } from './StoreContext';
import { sBtnDark, sField, sLabel, shell } from './parts';
import { lastOrder } from './Checkout';
import { useTitle } from './pages';
import { cx } from '../ui';
import { money } from '../utils/money';

const stepsFor = fulfilment => [['new', 'Received'], ['confirmed', 'Confirmed'], ['ready', fulfilment === 'delivery' ? 'Out for delivery' : 'Ready for pickup'], ['completed', 'Completed']];
const when = value => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function Track() {
  const { shop } = useStore();
  useTitle(`Track your order - ${shop.name}`);
  const saved = lastOrder();
  const [form, setForm] = useState({ number: saved ? String(saved.number) : '', phone: saved?.phone || '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);

  const find = async event => {
    event?.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setOrder(null);
    try { setOrder(await api.public.track(form.number.replace(/\D/g, ''), form.phone)); }
    catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };
  useEffect(() => { if (saved) find(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const steps = order ? stepsFor(order.fulfilment) : [];
  const current = order ? steps.findIndex(([key]) => key === order.status) : -1;
  return <div className={cx(shell, 'flex max-w-[640px] flex-col gap-6 pt-8')}>
    <div><h1 className="text-[30px] font-bold tracking-[-.02em]">Track your order</h1><p className="mt-1 text-[15px] text-muted">Enter the order number from your confirmation and the phone number you ordered with.</p></div>
    <form onSubmit={find} className="grid gap-3 rounded-2xl border border-line bg-white p-5 min-[560px]:grid-cols-[1fr_1.4fr_auto] min-[560px]:items-end">
      <label className={sLabel}>Order number<input className={sField} inputMode="numeric" value={form.number} onChange={event => setForm({ ...form, number: event.target.value })} placeholder="e.g. 12" required /></label>
      <label className={sLabel}>Phone number<input className={sField} type="tel" value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} placeholder="07X XXX XXXX" required /></label>
      <button className={cx(sBtnDark, 'min-[560px]:h-12')} disabled={busy}><MagnifyingGlass size={17} /> {busy ? 'Looking...' : 'Find order'}</button>
    </form>
    {error && <p role="alert" className="flex gap-2 rounded-xl bg-[#ffdad5]/70 p-4 text-[14px] text-[#8c1d18]"><Warning size={20} className="shrink-0" />{error}</p>}
    {order && <section className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><small className="text-[12px] uppercase tracking-[.06em] text-muted">Order</small><h2 className="text-[24px] font-bold">#{order.number}</h2><small className="text-[13px] text-muted">Placed {when(order.placedAt)}</small></div>
        <span className={cx('rounded-full px-3 py-1.5 text-[12px] font-medium uppercase tracking-[.05em]', order.status === 'cancelled' ? 'bg-[#ffdad5]/70 text-[#8c1d18]' : order.status === 'completed' ? 'bg-[#c5ffc8]/60 text-[#004418]' : 'bg-[#dce9ff]/60 text-[#0b3a85]')}>{order.statusLabel}</span></div>
      <p className="text-[15px] leading-6">Hi {order.customer}. {order.statusText}</p>
      {order.status !== 'cancelled' && <ol className="grid grid-cols-4 gap-1">
        {steps.map(([key, label], index) => { const done = index <= current; return <li key={key} className="flex flex-col items-center gap-2 text-center">
          <div className="flex w-full items-center"><span className={cx('h-0.5 flex-1', index === 0 ? 'opacity-0' : done ? 'bg-ink' : 'bg-line')} /><span className={cx('grid size-8 shrink-0 place-items-center rounded-full text-[12px]', done ? 'bg-ink text-white' : 'bg-soft text-muted')}>{done ? <Check size={15} weight="bold" /> : index + 1}</span><span className={cx('h-0.5 flex-1', index === steps.length - 1 ? 'opacity-0' : index < current ? 'bg-ink' : 'bg-line')} /></div>
          <span className={cx('text-[12px] leading-4', done ? 'font-medium text-ink' : 'text-muted')}>{label}</span></li>; })}
      </ol>}
      <ul className="flex flex-col gap-2 border-t border-line pt-4">{order.items.map((item, index) => <li key={index} className="flex justify-between gap-3 text-[14px]"><span className="min-w-0">{item.qty} × {item.name}{item.label && <small className="block text-[13px] text-muted">{item.label}</small>}</span><span className="shrink-0 tabular-nums">{money.format(item.price * item.qty)}</span></li>)}
        <li className="flex justify-between border-t border-line pt-3 text-[15px]"><b className="font-medium">Total</b><b className="tabular-nums">{money.format(order.total)}</b></li></ul>
    </section>}
  </div>;
}
