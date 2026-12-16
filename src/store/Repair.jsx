import React, { useState } from 'react';
import { CheckCircle, Warning, Wrench } from '@phosphor-icons/react';
import { api } from '../api';
import { href, useStore } from './StoreContext';
import { sBtnDark, sBtnLight, sField, sLabel, shell } from './parts';
import { useTitle } from './pages';
import { cx } from '../ui';
import { waLink } from '../utils/whatsapp';

const COMMON = ['Cracked screen', 'Battery drains fast', 'Not charging', 'Water damage', 'Speaker / mic problem', 'Camera problem'];

export default function Repair() {
  const { shop } = useStore();
  useTitle(`Book a repair - ${shop.name}`);
  const [form, setForm] = useState({ customer: '', phone: '', device: '', issue: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const set = (name, value) => setForm(current => ({ ...current, [name]: value }));
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try { const result = await api.public.repair(form); setDone({ ...result, customer: form.customer, device: form.device }); }
    catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };

  if (done) return <div className={cx(shell, 'pt-10')}><div className="mx-auto flex max-w-[520px] flex-col items-center gap-4 text-center">
    <span className="grid size-20 place-items-center rounded-full bg-[#c5ffc8]/60 text-[#1f7a3a]"><CheckCircle size={44} weight="fill" /></span>
    <h1 className="text-[30px] font-bold tracking-[-.02em]">Request received</h1>
    <p className="text-[15px] leading-7 text-[#44484c]">Thanks {done.customer.split(' ')[0]}. Your repair request <b>#REP-{done.ticket}</b> for the {done.device} is with our technicians. Bring the phone to the shop and we will check it and give you a price before we start.</p>
    <div className="flex w-full flex-col gap-2.5">{shop.whatsapp && <a className={sBtnDark} href={waLink(shop.whatsapp, `Hi, I booked repair #REP-${done.ticket} for my ${done.device}.`)} target="_blank" rel="noreferrer">Message us on WhatsApp</a>}<a href={href()} className={sBtnLight}>Back to the shop</a></div>
  </div></div>;

  return <div className={cx(shell, 'flex max-w-[640px] flex-col gap-6 pt-8')}>
    <div className="flex items-start gap-4"><span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#fff5d8]"><Wrench size={28} /></span><div><h1 className="text-[30px] font-bold leading-[1.1] tracking-[-.02em]">Book a repair</h1><p className="mt-1 text-[15px] leading-6 text-muted">Tell us what is wrong. We will inspect your phone, quote a price and only start once you agree.</p></div></div>
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
      <label className={sLabel}>Your name<input className={sField} value={form.customer} onChange={event => set('customer', event.target.value)} required minLength={2} autoComplete="name" /></label>
      <label className={sLabel}>Phone number<input className={sField} type="tel" value={form.phone} onChange={event => set('phone', event.target.value)} placeholder="07X XXX XXXX" required minLength={7} autoComplete="tel" /></label>
      <label className={sLabel}>Which phone?<input className={sField} value={form.device} onChange={event => set('device', event.target.value)} placeholder="e.g. iPhone 13, Galaxy A54" required minLength={2} /></label>
      <div className="flex flex-col gap-2"><span className="text-[13px] font-medium">What is the problem?</span>
        <div className="flex flex-wrap gap-2">{COMMON.map(item => <button type="button" key={item} onClick={() => set('issue', form.issue.includes(item) ? form.issue : `${form.issue ? `${form.issue}. ` : ''}${item}`)} className="rounded-full border border-line px-3.5 py-2 text-[13px] transition hover:bg-soft active:scale-95">{item}</button>)}</div>
        <textarea className={cx(sField, 'h-auto min-h-[96px] py-3')} value={form.issue} onChange={event => set('issue', event.target.value)} placeholder="Describe the problem" required minLength={5} /></div>
      <input className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={event => set('website', event.target.value)} />
      {error && <p role="alert" className="flex gap-2 rounded-xl bg-[#ffdad5]/70 p-3 text-[13px] text-[#8c1d18]"><Warning size={18} className="shrink-0" />{error}</p>}
      <button className={cx(sBtnDark, 'w-full')} disabled={busy}>{busy ? 'Sending...' : 'Send repair request'}</button>
    </form>
  </div>;
}
