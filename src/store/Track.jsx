import React, { useEffect, useRef, useState } from 'react';
import { ArrowClockwise, Check, CircleNotch, WhatsappLogo, Warning } from '@phosphor-icons/react';
import { api } from '../api';
import { useStore } from './StoreContext';
import { pageWrap, sBtnDark, sBtnLight, sField, sLabel, tH1, tH2 } from './parts';
import { PLACEHOLDER, ShopContact, FieldError } from './RepairParts';
import { lastOrder, rememberOrder } from './Checkout';
import { useTitle } from './pages';
import { waLink } from '../utils/whatsapp';
import { cx } from '../ui';
import { money } from '../utils/money';

const MSG = {
  notFound: 'We could not find an order with those details. Check the order number and phone number, then try again.',
  limited: 'Too many tries. Please wait a few minutes and try again.',
  offline: 'We could not reach the shop right now. Check your connection and try again.',
};
const COOLDOWN = 10;
const LIVE_REFRESH_MS = 5000;
const muted = 'text-[#6b6867]';
const stepsFor = fulfilment => [['new', 'Received'], ['confirmed', 'Confirmed'], ['ready', fulfilment === 'delivery' ? 'Out for delivery' : 'Ready for pickup'], ['completed', 'Completed']];
const repairSteps = [['received', 'Received'], ['diagnosing', 'Diagnosing'], ['awaiting_parts', 'Awaiting parts'], ['in_repair', 'In repair'], ['ready_for_pickup', 'Ready for pickup'], ['completed', 'Completed'], ['collected', 'Collected']];
const placed = value => { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const shortDate = value => { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const orderDigits = value => String(value || '').replace(/\D/g, '');

// Remembered order, validated: a malformed or stale value is ignored.
const readSaved = () => {
  const saved = lastOrder();
  if (!saved || typeof saved !== 'object') return null;
  const number = orderDigits(saved.number);
  const phone = typeof saved.phone === 'string' ? saved.phone : '';
  return number && phone ? { number, phone } : null;
};

function Contact({ shop, order }) {
  const reference = order.type === 'repair' ? `repair REP-${order.number}` : `order WA-${order.number}`;
  const message = `Hi, about ${reference}.`;
  return <>
    <ShopContact shop={shop} variant="card" skipWhatsapp />
    {shop.whatsapp
      ? <a className={cx(sBtnDark, 'w-full')} href={waLink(shop.whatsapp, message)} target="_blank" rel="noreferrer"><WhatsappLogo size={18} aria-hidden="true" />Message us about this order</a>
      : <p className={cx('flex items-center gap-3 text-[14px]', muted)}><WhatsappLogo size={18} aria-hidden="true" className="shrink-0" />{PLACEHOLDER.whatsapp}</p>}
  </>;
}

function Result({ order, shop, headingRef, onAnother }) {
  const steps = stepsFor(order.fulfilment);
  const current = steps.findIndex(([key]) => key === order.status);
  const cancelled = order.status === 'cancelled';
  const delivery = order.fulfilment === 'delivery';
  const done = order.status === 'completed';
  const chip = cancelled ? 'border border-[#8c1d18]/30 bg-white text-[#8c1d18]' : done ? 'border border-line bg-gold-soft' : 'border border-line bg-soft';
  return <div className="flex flex-col gap-6">
    <div><button type="button" className={sBtnLight} onClick={onAnother}>Track another order</button></div>
    <div className="grid gap-8 min-[1280px]:grid-cols-[1fr_320px] min-[1280px]:items-start">
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-1">
          <span className={cx('text-[12px] uppercase tracking-[.06em]', muted)}>Order</span>
          <div className="flex flex-wrap items-center gap-3">
            <h2 ref={headingRef} tabIndex={-1} className={cx(tH2, 'outline-none')}>WA-{order.number}</h2>
            <span className={cx('rounded-full px-3 py-1 text-[12px]', chip)}>{order.statusLabel}</span>
          </div>
          {placed(order.placedAt) && <span className={cx('text-[13px]', muted)}>Placed {placed(order.placedAt)}</span>}
          <span className="mt-1 inline-flex w-max items-center gap-1.5 text-[12px] text-[#28713b]"><span className="size-1.5 rounded-full bg-[#2f8a49]" aria-hidden="true" />Updates automatically</span>
        </div>
        {cancelled
          ? <div className="flex flex-col gap-3 rounded-2xl border border-line bg-soft p-5">
            <p className="text-[14px]">This order was cancelled.</p>
            <p className={cx('text-[14px]', muted)}>If you did not expect this, message us and we will help.</p>
            <Contact shop={shop} order={order} />
          </div>
          : <>
            <p className="text-[14px] leading-5">{order.customer ? `Hi ${order.customer}. ` : ''}{order.statusText}</p>
            <ol aria-label="Order progress" className="flex flex-col">
              {steps.map(([key, label], index) => {
                const isDone = index < current || (index === current && done);
                const isCurrent = index === current && !isDone;
                return <li key={key} aria-current={isCurrent ? 'step' : undefined} className="relative flex gap-4 pb-6 last:pb-0">
                  {index < steps.length - 1 && <span aria-hidden="true" className={cx('absolute bottom-0 left-4 top-8 w-px', index < current ? 'bg-ink' : 'bg-line')} />}
                  <span className={cx('relative grid size-8 shrink-0 place-items-center rounded-full text-[13px]', isDone ? 'bg-ink text-white' : isCurrent ? 'border border-gold bg-gold-soft text-ink' : cx('border border-line bg-white', muted))}>
                    {isDone ? <><Check size={16} aria-hidden="true" /><span className="sr-only">Done</span></> : <><span aria-hidden="true">{index + 1}</span>{isCurrent && <span className="sr-only">Current step</span>}</>}
                  </span>
                  <span className={cx('self-center text-[14px]', index > current && muted)}>{label}</span>
                </li>;
              })}
            </ol>
          </>}
        <ul className="flex flex-col gap-3 border-t border-line pt-4">
          {order.items.map((item, index) => <li key={index} className="flex justify-between gap-4 text-[14px]">
            <span className="flex min-w-0 flex-1 gap-2">
              <span className={cx('shrink-0 tabular-nums', muted)}>{item.qty} x</span>
              <span className="min-w-0 flex-1"><span title={item.name} className="block truncate">{item.name}</span>{item.label && <span title={item.label} className={cx('block truncate text-[13px]', muted)}>{item.label}</span>}</span>
            </span>
            <bdi className="shrink-0 tabular-nums">{money.format(item.price * item.qty)}</bdi>
          </li>)}
          <li className="flex justify-between gap-4 border-t border-line pt-3 text-[14px]"><span>Total</span><bdi className="tabular-nums">{money.format(order.total)}</bdi></li>
          {delivery && <li className={cx('text-[12px]', muted)}>Delivery fee is confirmed on WhatsApp.</li>}
          <li className={cx('text-[12px]', muted)}>Pay on delivery or at the shop.</li>
        </ul>
      </div>
      {!cancelled && <aside className="flex flex-col gap-3 rounded-2xl border border-line bg-soft p-5 min-[1280px]:sticky min-[1280px]:top-24">
        <h3 className="text-[14px]">{delivery ? 'Delivery' : 'Pickup at the shop'}</h3>
        {delivery && <p className={cx('text-[13px]', muted)}>{order.address ? `Delivery to ${order.address}` : 'We confirm the delivery details on WhatsApp.'}</p>}
        <Contact shop={shop} order={order} />
      </aside>}
    </div>
  </div>;
}

function RepairResult({ repair, shop, headingRef, onAnother }) {
  const current = repairSteps.findIndex(([key]) => key === repair.status);
  const cancelled = repair.status === 'cancelled';
  return <div className="flex flex-col gap-6">
    <div><button type="button" className={sBtnLight} onClick={onAnother}>Track another ticket</button></div>
    <div className="grid gap-8 min-[900px]:grid-cols-[1fr_320px] min-[900px]:items-start">
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-1">
          <span className={cx('text-[12px] uppercase tracking-[.06em]', muted)}>Repair ticket</span>
          <div className="flex flex-wrap items-center gap-3"><h2 ref={headingRef} tabIndex={-1} className={cx(tH2, 'outline-none')}>REP-{repair.number}</h2><span className={cx('rounded-full border border-line px-3 py-1 text-[12px]', cancelled ? 'text-[#8c1d18]' : 'bg-soft')}>{repair.statusLabel}</span></div>
          {placed(repair.receivedAt) && <span className={cx('text-[13px]', muted)}>Received {placed(repair.receivedAt)}</span>}
          <span className="mt-1 inline-flex w-max items-center gap-1.5 text-[12px] text-[#28713b]"><span className="size-1.5 rounded-full bg-[#2f8a49]" aria-hidden="true" />Updates automatically</span>
        </div>
        <p className="text-[14px] leading-5">{repair.customer ? `Hi ${repair.customer}. ` : ''}{repair.statusText}</p>
        {!cancelled && <ol aria-label="Repair progress" className="flex flex-col">
          {repairSteps.map(([key,label],index)=>{const done=index<current||repair.status==='collected';const active=index===current&&!done;return <li key={key} aria-current={active?'step':undefined} className="relative flex gap-4 pb-5 last:pb-0">{index<repairSteps.length-1&&<span aria-hidden="true" className={cx('absolute bottom-0 left-4 top-8 w-px',index<current?'bg-ink':'bg-line')}/>}<span className={cx('relative grid size-8 shrink-0 place-items-center rounded-full text-[13px]',done?'bg-ink text-white':active?'border border-gold bg-gold-soft':'border border-line bg-white text-muted')}>{done?<Check size={16}/>:index+1}</span><span className={cx('self-center text-[14px]',index>current&&muted)}>{label}</span></li>})}
        </ol>}
        <dl className="grid gap-3 border-t border-line pt-4 text-[14px] min-[560px]:grid-cols-2"><div><dt className={muted}>Device</dt><dd>{repair.device}</dd></div><div><dt className={muted}>Expected date</dt><dd>{shortDate(repair.due)||'To be confirmed'}</dd></div><div className="min-[560px]:col-span-2"><dt className={muted}>Reported issue</dt><dd>{repair.issue}</dd></div>{repair.imei&&repair.imei!=='Not given'&&<div><dt className={muted}>IMEI / serial</dt><dd className="tabular-nums">{repair.imei}</dd></div>}<div><dt className={muted}>Estimated fee</dt><dd className="tabular-nums">{money.format(repair.fee||0)}</dd></div></dl>
      </div>
      <aside className="flex flex-col gap-3 rounded-2xl border border-line bg-soft p-5 min-[900px]:sticky min-[900px]:top-24"><h3 className="text-[14px]">Need help with this repair?</h3><Contact shop={shop} order={{type:'repair',number:repair.number}} /></aside>
    </div>
  </div>;
}

export default function Track() {
  const { shop } = useStore();
  useTitle(`Track your order - ${shop.name}`);
  const [saved, setSaved] = useState(readSaved);
  const [trackType, setTrackType] = useState('order');
  const [form, setForm] = useState(() => ({ number: saved ? `WA-${saved.number}` : '', phone: saved?.phone || '' }));
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null); // { kind, text }
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const inflight = useRef(false);
  const lastQuery = useRef(null);
  const numberRef = useRef(null);
  const phoneRef = useRef(null);
  const alertRef = useRef(null);
  const headingRef = useRef(null);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  useEffect(() => { if (error) alertRef.current?.focus(); }, [error]);
  useEffect(() => { if (order) headingRef.current?.focus(); }, [order]);
  useEffect(() => {
    if (!order || !lastQuery.current) return undefined;
    let stopped = false;
    let polling = false;
    const refresh = async () => {
      if (stopped || polling || document.visibilityState === 'hidden') return;
      polling = true;
      const query = lastQuery.current;
      try {
        const fresh = query.type === 'repair' ? await api.public.trackRepair(query.number, query.phone) : await api.public.track(query.number, query.phone);
        if (!stopped) setOrder(current => JSON.stringify(current) === JSON.stringify(fresh) ? current : fresh);
      } catch { /* keep the last confirmed status; the next interval retries */ }
      finally { polling = false; }
    };
    const timer = window.setInterval(refresh, LIVE_REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [order?.number, order?.type]);

  const run = async query => {
    if (inflight.current) return;
    inflight.current = true; lastQuery.current = query;
    setBusy(true); setError(null); setOrder(null);
    try {
      const found = query.type === 'repair' ? await api.public.trackRepair(query.number, query.phone) : await api.public.track(query.number, query.phone);
      if (query.type === 'order') rememberOrder({ number: Number(query.number), phone: query.phone });
      setOrder(found);
    } catch (cause) {
      const status = cause?.status;
      if (status === 404) setError({ kind: 'notFound', text: MSG.notFound });
      else if (status === 429) { setError({ kind: 'limited', text: MSG.limited }); setCooldown(COOLDOWN); }
      else if (status === 400 && cause.message) setError({ kind: 'invalid', text: cause.message });
      else setError({ kind: 'offline', text: MSG.offline });
    } finally { inflight.current = false; setBusy(false); }
  };

  const submit = event => {
    event.preventDefault();
    if (inflight.current || cooldown > 0) return;
    const number = orderDigits(form.number);
    const type = trackType;
    const phone = form.phone.trim();
    const errors = {};
    if (!form.number.trim()) errors.number = 'Enter your order number.';
    else if (!number) errors.number = type === 'repair' ? 'Repair tickets look like REP-11.' : 'Order numbers look like WA-8.';
    if (!phone) errors.phone = 'Enter the phone number you ordered with.';
    else if (orderDigits(phone).length < 9) errors.phone = 'Enter a valid phone number, at least 9 digits.';
    setFieldErrors(errors);
    if (errors.number) { numberRef.current?.focus(); return; }
    if (errors.phone) { phoneRef.current?.focus(); return; }
    run({ number, phone, type });
  };

  const another = () => {
    setOrder(null); setError(null);
    setTimeout(() => numberRef.current?.focus(), 0);
  };
  const useAnother = () => {
    setSaved(null); setForm({ number: '', phone: '' }); setFieldErrors({});
    numberRef.current?.focus();
  };
  const chooseType = type => {
    setTrackType(type); setSaved(null); setOrder(null); setError(null); setFieldErrors({});
    setForm(current => ({ ...current, number: '' }));
    window.requestAnimationFrame(() => numberRef.current?.focus());
  };
  const set = key => event => { setForm({ ...form, [key]: event.target.value }); if (fieldErrors[key]) setFieldErrors({ ...fieldErrors, [key]: '' }); };

  const label = busy ? 'Looking...' : cooldown > 0 ? `Try again in ${cooldown}s` : 'Track order';
  const showForm = !order;
  return <div className={cx(pageWrap, 'flex max-w-[960px] flex-col gap-6 pb-8')}>
    <div className="flex flex-col gap-1"><h1 className={tH1}>Track an order or repair</h1><p className={cx('text-[14px] leading-5', muted)}>Enter your WA order number or REP repair ticket and the matching phone number.</p></div>
    <div aria-live="polite" className="flex flex-col gap-6">
      {showForm && <div className="grid gap-6 min-[720px]:grid-cols-[1fr_320px] min-[720px]:gap-8 min-[720px]:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {saved && <div className="flex items-center justify-between gap-3 rounded-xl bg-gold-soft px-3 py-2 text-[13px]">
            <span>Showing your last order, WA-{saved.number}.</span>
            <button type="button" className="underline outline-none focus-visible:border-b focus-visible:border-gold" onClick={useAnother}>Use another order</button>
          </div>}
          {error && <div ref={alertRef} tabIndex={-1} role="alert" className="flex flex-wrap items-start gap-3 rounded-xl border border-[#8c1d18]/30 bg-white p-3 text-[14px] text-[#8c1d18] outline-none">
            <Warning size={20} aria-hidden="true" className="mt-px shrink-0" /><span className="min-w-0 flex-1">{error.text}</span>
            {error.kind === 'offline' && <button type="button" className={cx(sBtnLight, 'w-full min-[720px]:w-auto')} disabled={busy} onClick={() => lastQuery.current && run(lastQuery.current)}><ArrowClockwise size={16} aria-hidden="true" />Try again</button>}
          </div>}
          <div className="grid grid-cols-2 rounded-full border border-line bg-soft p-1" role="group" aria-label="What would you like to track?">
            <button type="button" aria-pressed={trackType==='order'} onClick={()=>chooseType('order')} className={cx('h-9 rounded-full px-3 text-[13px] transition',trackType==='order'?'bg-ink text-white shadow-sm':'text-muted hover:text-ink')}>WhatsApp order</button>
            <button type="button" aria-pressed={trackType==='repair'} onClick={()=>chooseType('repair')} className={cx('h-9 rounded-full px-3 text-[13px] transition',trackType==='repair'?'bg-ink text-white shadow-sm':'text-muted hover:text-ink')}>Repair ticket</button>
          </div>
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <label className={sLabel}>{trackType==='repair'?'Repair ticket number':'WhatsApp order number'}
              <input ref={numberRef} className={sField} value={form.number} onChange={set('number')} placeholder={trackType==='repair'?'REP-11':'WA-8'} autoComplete="off" dir="ltr"
                aria-invalid={fieldErrors.number ? 'true' : undefined} aria-describedby={fieldErrors.number ? 'track-number-err track-number-help' : 'track-number-help'} />
              <span id="track-number-help" className={cx('text-[12px]', muted)}>{trackType==='repair'?'Use the REP number shown on your repair ticket':'Use the WA number from your order confirmation'}</span>
              {fieldErrors.number && <FieldError id="track-number-err">{fieldErrors.number}</FieldError>}
            </label>
            <div className="border-t border-line" />
            <label className={sLabel}>Phone number
              <input ref={phoneRef} className={sField} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" value={form.phone} onChange={set('phone')} placeholder="07X XXX XXXX"
                aria-invalid={fieldErrors.phone ? 'true' : undefined} aria-describedby={fieldErrors.phone ? 'track-phone-err track-phone-help' : 'track-phone-help'} />
              <span id="track-phone-help" className={cx('text-[12px]', muted)}>The number you ordered with</span>
              {fieldErrors.phone && <FieldError id="track-phone-err">{fieldErrors.phone}</FieldError>}
            </label>
            <div className="border-t border-line" />
            <button type="submit" className={cx(sBtnDark, 'w-full min-[720px]:w-auto min-[720px]:self-start')} disabled={busy || cooldown > 0}>
              {busy && <CircleNotch size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}{label}
            </button>
          </form>
          {busy && <div aria-hidden="true" className="flex flex-col gap-3"><div className="h-4 w-1/3 animate-pulse rounded-full bg-soft motion-reduce:animate-none" /><div className="h-4 w-full animate-pulse rounded-full bg-soft motion-reduce:animate-none" /><div className="h-4 w-2/3 animate-pulse rounded-full bg-soft motion-reduce:animate-none" /></div>}
        </div>
        <aside className="flex flex-col gap-3 rounded-2xl border border-line bg-soft p-5">
          <h2 className="text-[14px]">Need help?</h2>
          <ShopContact shop={shop} variant="card" />
        </aside>
      </div>}
      {order && (order.type === 'repair' ? <RepairResult repair={order} shop={shop} headingRef={headingRef} onAnother={another} /> : <Result order={order} shop={shop} headingRef={headingRef} onAnother={another} />)}
    </div>
  </div>;
}
