import React, { useState } from 'react';
import { CheckCircle, Minus, Plus, ShoppingBag, Storefront, Trash, Truck, Warning, WhatsappLogo } from '@phosphor-icons/react';
import { api } from '../api';
import { href, useStore } from './StoreContext';
import { Notice, ProductImage, sBtnDark, sBtnLight, sField, sLabel, shell } from './parts';
import { useTitle } from './pages';
import { cx } from '../ui';
import { money } from '../utils/money';
import { waLink } from '../utils/whatsapp';

const LAST_KEY = 'dmobile.lastorder.v1';
export const rememberOrder = order => { try { localStorage.setItem(LAST_KEY, JSON.stringify(order)); } catch { /* ignore */ } };
export const lastOrder = () => { try { return JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); } catch { return null; } };

function LineRow({ line, setQty }) {
  const { product, variant } = line;
  if (line.missing) return <li className="flex items-center gap-3 rounded-2xl border border-line p-3 text-[14px]"><Warning size={22} className="text-[#b54708]" /><span className="flex-1 text-muted">An item in your basket is no longer available.</span><button className="text-[13px] underline" onClick={() => setQty(line.variantId, 0)}>Remove</button></li>;
  const room = Math.max(0, variant.max);
  return <li className={cx('flex gap-3 rounded-2xl border border-line bg-white p-3', line.unavailable && 'opacity-60')}>
    <a href={href(`product/${product.id}`)} className="shrink-0"><ProductImage src={variant.imageUrl || product.imageUrl} name={product.name} className="size-[84px] rounded-xl" /></a>
    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
      <div className="min-w-0"><a href={href(`product/${product.id}`)} className="block truncate text-[15px] font-medium hover:underline">{product.name}</a>{variant.label && <small className="block truncate text-[13px] text-muted">{variant.label}</small>}{line.unavailable && <small className="text-[12px] font-medium text-[#b54708]">Sold out - remove to continue</small>}</div>
      <div className="flex items-center justify-between gap-2">
        {line.unavailable ? <span /> : <div className="flex h-10 items-center rounded-full border border-line"><button className="grid size-10 place-items-center rounded-full hover:bg-soft active:scale-90" onClick={() => setQty(line.variantId, line.qty - 1)} aria-label="Less"><Minus size={14} /></button><span className="w-7 text-center text-[14px] tabular-nums">{line.qty}</span><button className="grid size-10 place-items-center rounded-full hover:bg-soft active:scale-90 disabled:opacity-30" disabled={line.qty >= room} onClick={() => setQty(line.variantId, line.qty + 1)} aria-label="More"><Plus size={14} /></button></div>}
        <b className="text-[15px] font-medium tabular-nums">{money.format(line.price * line.qty)}</b>
        <button className="grid size-10 place-items-center rounded-full text-muted hover:bg-soft hover:text-[#b3261e] active:scale-90" onClick={() => setQty(line.variantId, 0)} aria-label="Remove"><Trash size={18} /></button>
      </div>
    </div>
  </li>;
}

const Summary = ({ valid, total, children }) => <aside className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 min-[860px]:sticky min-[860px]:top-[92px]">
  <b className="text-[17px] font-bold">Order summary</b>
  <div className="flex justify-between text-[14px]"><span className="text-muted">Items ({valid.reduce((sum, line) => sum + line.qty, 0)})</span><span className="tabular-nums">{money.format(total)}</span></div>
  <div className="flex justify-between text-[14px]"><span className="text-muted">Delivery</span><span className="text-right text-[13px] text-muted">We confirm the fee on WhatsApp</span></div>
  <div className="flex items-baseline justify-between border-t border-line pt-3"><b className="text-[15px] font-medium">Total</b><b className="text-[22px] font-bold tabular-nums">{money.format(total)}</b></div>
  {children}
</aside>;

export function Cart() {
  const { lines, valid, total, setQty, shop } = useStore();
  useTitle(`Basket - ${shop.name}`);
  const blocked = lines.some(line => line.unavailable || line.missing);
  return <div className={cx(shell, 'flex flex-col gap-5 pt-6 min-[720px]:pt-8')}>
    <h1 className="text-[28px] font-bold tracking-[-.02em] min-[720px]:text-[34px]">Your basket</h1>
    {!lines.length ? <Notice icon={<ShoppingBag size={26} />} title="Your basket is empty" text="Add a phone or accessory and it will appear here."><a href={href('shop')} className={sBtnDark}>Start shopping</a></Notice>
      : <div className="grid items-start gap-5 [&>*]:min-w-0 min-[860px]:grid-cols-[1fr_360px]">
        <ul className="flex flex-col gap-3">{lines.map(line => <LineRow key={line.variantId} line={line} setQty={setQty} />)}</ul>
        <Summary valid={valid} total={total}>
          <a href={blocked || !valid.length ? undefined : href('checkout')} aria-disabled={blocked || !valid.length} className={cx(sBtnDark, 'w-full', (blocked || !valid.length) && 'pointer-events-none opacity-50')}>Checkout</a>
          <a href={href('shop')} className="text-center text-[14px] text-gold-dark hover:underline">Continue shopping</a>
        </Summary>
      </div>}
  </div>;
}

export function Checkout() {
  const { valid, lines, total, clear, reload, shop, setQty } = useStore();
  useTitle(`Checkout - ${shop.name}`);
  const saved = lastOrder();
  const [form, setForm] = useState({ customer: saved?.customer || '', phone: saved?.phone || '', fulfilment: 'pickup', address: '', notes: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const set = (name, value) => setForm(current => ({ ...current, [name]: value }));
  const blocked = lines.some(line => line.unavailable || line.missing);

  const submit = async event => {
    event.preventDefault();
    if (busy || blocked || !valid.length) return;
    setBusy(true); setError('');
    try {
      const result = await api.public.order({ ...form, items: valid.map(line => ({ variantId: line.variantId, qty: line.qty })) });
      rememberOrder({ number: result.number, customer: form.customer, phone: form.phone });
      setDone({ ...result, customer: form.customer, phone: form.phone, fulfilment: form.fulfilment });
      clear();
    } catch (cause) {
      setError(cause.status === 409 ? `${cause.message} Please check your basket.` : cause.message);
      if (cause.status === 409) reload();
    } finally { setBusy(false); }
  };

  if (done) return <div className={cx(shell, 'pt-10')}><div className="mx-auto flex max-w-[520px] flex-col items-center gap-4 text-center">
    <span className="grid size-20 place-items-center rounded-full bg-[#c5ffc8]/60 text-[#1f7a3a]"><CheckCircle size={44} weight="fill" /></span>
    <h1 className="text-[30px] font-bold tracking-[-.02em]">Thank you, {done.customer.split(' ')[0]}!</h1>
    <p className="text-[15px] leading-7 text-[#44484c]">We received your order <b>#{done.number}</b> for <b>{money.format(done.total)}</b>. We will confirm it on WhatsApp shortly and {done.fulfilment === 'delivery' ? 'let you know when it is on its way.' : 'tell you when it is ready to collect.'} You pay {done.fulfilment === 'delivery' ? 'on delivery' : 'at the shop'}.</p>
    <div className="w-full rounded-2xl bg-soft p-4 text-left text-[14px]"><b className="mb-1 block font-medium">Keep your order number</b><span className="text-muted">Use order number <b className="text-ink">{done.number}</b> and your phone number to track your order any time.</span></div>
    <div className="flex w-full flex-col gap-2.5">
      <a href={href('track')} className={sBtnDark}>Track my order</a>
      {shop.whatsapp && <a className={sBtnLight} href={waLink(shop.whatsapp, `Hi, I just placed order #${done.number} (${money.format(done.total)}). Thank you!`)} target="_blank" rel="noreferrer"><WhatsappLogo size={19} className="text-[#1f9d55]" /> Chat with us on WhatsApp</a>}
      <a href={href('shop')} className="text-[14px] text-gold-dark hover:underline">Keep shopping</a>
    </div>
  </div></div>;

  if (!lines.length) return <div className={cx(shell, 'pt-10')}><Notice icon={<ShoppingBag size={26} />} title="Your basket is empty" text="Add something to your basket before checking out."><a href={href('shop')} className={sBtnDark}>Start shopping</a></Notice></div>;

  return <div className={cx(shell, 'flex flex-col gap-5 pt-6 min-[720px]:pt-8')}>
    <div><a href={href('cart')} className="text-[13px] text-muted hover:underline">&larr; Back to basket</a><h1 className="mt-1 text-[28px] font-bold tracking-[-.02em] min-[720px]:text-[34px]">Checkout</h1></div>
    <form onSubmit={submit} className="grid items-start gap-5 [&>*]:min-w-0 min-[860px]:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
          <b className="text-[17px] font-bold">Your details</b>
          <label className={sLabel}>Full name<input className={sField} value={form.customer} onChange={event => set('customer', event.target.value)} placeholder="e.g. Nimal Perera" autoComplete="name" required minLength={2} /></label>
          <label className={sLabel}>WhatsApp / phone number<input className={sField} type="tel" inputMode="tel" value={form.phone} onChange={event => set('phone', event.target.value)} placeholder="07X XXX XXXX" autoComplete="tel" required minLength={7} /></label>
          <input className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={form.website} onChange={event => set('website', event.target.value)} />
        </section>
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
          <b className="text-[17px] font-bold">How would you like to get it?</b>
          <div className="grid gap-3 min-[560px]:grid-cols-2">
            {[['pickup', Storefront, 'Pick up from the shop', 'Pay when you collect'], ['delivery', Truck, 'Delivery', 'Pay on delivery']].map(([key, Icon, title, text]) => <button type="button" key={key} onClick={() => set('fulfilment', key)} className={cx('flex items-center gap-3 rounded-xl border-2 p-4 text-left transition active:scale-[.98]', form.fulfilment === key ? 'border-ink bg-soft' : 'border-line hover:border-[#bdb9b7]')}><Icon size={26} /><span className="flex flex-col"><b className="text-[15px] font-medium">{title}</b><small className="text-[13px] text-muted">{text}</small></span></button>)}
          </div>
          {form.fulfilment === 'delivery' && <label className={sLabel}>Delivery address<textarea className={cx(sField, 'h-auto min-h-[84px] py-3')} value={form.address} onChange={event => set('address', event.target.value)} placeholder="House / street / town / district" required minLength={5} /></label>}
          <label className={sLabel}>Notes <span className="font-normal text-muted">(optional)</span><input className={sField} value={form.notes} onChange={event => set('notes', event.target.value)} placeholder="Colour preference, best time to call..." /></label>
        </section>
        <section className="flex gap-3 rounded-2xl bg-soft p-4 text-[14px] leading-6"><WhatsappLogo size={24} className="mt-0.5 shrink-0 text-[#1f9d55]" /><span><b className="font-medium">No payment needed now.</b> We message you on WhatsApp to confirm your order. You pay {form.fulfilment === 'delivery' ? 'on delivery' : 'when you collect'}.</span></section>
      </div>
      <Summary valid={valid} total={total}>
        <ul className="flex max-h-[200px] flex-col gap-2 overflow-y-auto border-t border-line pt-3">{valid.map(line => <li key={line.variantId} className="flex justify-between gap-3 text-[13px]"><span className="min-w-0 truncate">{line.qty} × {line.product.name}{line.variant.label ? ` · ${line.variant.label}` : ''}</span><span className="shrink-0 tabular-nums">{money.format(line.price * line.qty)}</span></li>)}</ul>
        {blocked && <p className="flex gap-2 rounded-xl bg-[#fff0c8]/70 p-3 text-[13px] text-[#633000]"><Warning size={18} className="shrink-0" /> Something in your basket is no longer available. <a className="underline" href={href('cart')}>Review basket</a></p>}
        {error && <p role="alert" className="flex gap-2 rounded-xl bg-[#ffdad5]/70 p-3 text-[13px] text-[#8c1d18]"><Warning size={18} className="shrink-0" />{error}</p>}
        <button className={cx(sBtnDark, 'w-full')} disabled={busy || blocked || !valid.length}>{busy ? 'Sending your order...' : `Place order · ${money.format(total)}`}</button>
      </Summary>
    </form>
  </div>;
}
