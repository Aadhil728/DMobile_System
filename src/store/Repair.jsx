import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle, CircleNotch, Warning, Wrench } from '@phosphor-icons/react';
import { api } from '../api';
import { href, useStore } from './StoreContext';
import { pageWrap, sArea, sBtnDark, sBtnLight, sField, sLabel, tH1, tH2 } from './parts';
import { FieldError, IssueTile, NumberDot, PLACEHOLDER, ShopContact, StepHead } from './RepairParts';
import { useTitle } from './pages';
import ModelPicker from './ModelPicker';
import { cx } from '../ui';
import { waLink } from '../utils/whatsapp';

const COMMON = ['Cracked screen', 'Battery drains fast', 'Not charging', 'Water damage', 'Speaker / mic problem', 'Camera problem'];

const STEPS = [['Book', 'Tell us your phone and the problem.'], ['We inspect and quote', 'We inspect your phone and quote a price.'], ['You approve', 'We start only when you agree.'], ['Collect', 'You pay at the shop.']];

const phoneOk =value => {
  let digits = value.replace(/[\s()-]/g, '');
  if (/^\+94\d{9}$/.test(digits)) digits = digits.slice(3);
  else if (/^94\d{9}$/.test(digits)) digits = digits.slice(2);
  return /^0?\d{9}$/.test(digits);
};
const dueText = () => { const date = new Date(); date.setDate(date.getDate() + 3); return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };

function validate(form) {
  const errors = {};
  if (form.customer.trim().length < 2) errors.customer = 'Enter your name, at least 2 letters';
  if (!phoneOk(form.phone)) errors.phone = 'Enter a phone number we can reach, like 0771234567';
  if (form.device.trim().length < 2) errors.device = 'Enter the phone model, like iPhone 13 or Galaxy A54';
  if (form.issue.trim().length < 5) errors.issue = 'Tell us what is wrong, in at least 5 letters';
  return errors;
}

export default function Repair() {
  const { shop } = useStore();
  useTitle(`Book a repair - ${shop.name}`);
  const [form, setForm] = useState({ customer: '', phone: '', device: '', issue: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [limited, setLimited] = useState(false);
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(null);
  const headingRef = useRef(null);
  const set = (name, value) => { setForm(current => ({ ...current, [name]: value })); if (errors[name]) setErrors(current => ({ ...current, [name]: undefined })); };
  const [sent, setSent] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (!done) return;
    headingRef.current?.focus({ preventScroll: true });
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  }, [done]);
  const toggleChip = item => {
    if (form.issue.includes(item)) {
      const text = form.issue.replace(`. ${item}`, '').replace(`${item}. `, '').replace(item, '').replace(/^[.\s]+/, '');
      set('issue', text);
    } else set('issue', `${form.issue.trim() ? `${form.issue.trim().replace(/\.$/, '')}. ` : ''}${item}`);
  };
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    const found = validate(form);
    setErrors(found);
    const first = ['customer', 'phone', 'device', 'issue'].find(name => found[name]);
    if (first) { document.getElementById(`repair-${first}`)?.focus(); return; }
    setBusy(true); setError(''); setLimited(false);
    try {
      const result = await api.public.repair(form);
      const ticket = { ...result, customer: form.customer.trim(), device: form.device.trim(), due: dueText() };
      // Keep the ticket now, show the button's success state, then swap screens after a short pause.
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const wait = reduced ? 400 : 700;
      setSent(true);
      timers.current.push(setTimeout(() => setLeaving(true), Math.max(wait - 150, 0)));
      timers.current.push(setTimeout(() => { setDone(ticket); setSent(false); setLeaving(false); }, wait));
    }
    catch (cause) { setError(cause.message); setLimited(cause.status === 429); }
    finally { setBusy(false); }
  };
  const fieldProps = name => ({ id: `repair-${name}`, 'aria-invalid': errors[name] ? true : undefined, 'aria-describedby': errors[name] ? `repair-${name}-error` : name === 'phone' ? 'repair-phone-hint' : undefined });
  const fieldError = name => errors[name] && <FieldError id={`repair-${name}-error`}>{errors[name]}</FieldError>;
  const bad = name => errors[name] && 'border-[#8c1d18] bg-[#fff5f4]';
  const tel = shop.phone ? shop.phone.replace(/\s/g, '') : '';
  const group = 'min-w-0 border-t border-line py-6 first:border-t-0 first:pt-0';
  const label = sLabel;
  const reset = () => { setForm({ customer: '', phone: '', device: '', issue: '', website: '' }); setErrors({}); setError(''); setLimited(false); setDone(null); setSent(false); setLeaving(false); };
  const locked = busy || sent;

  if (done) return <div className={pageWrap}><div className="mx-auto flex max-w-[560px] animate-repair-rise flex-col items-center gap-6 text-center motion-reduce:animate-repair-fade">
    <span className="grid size-16 place-items-center rounded-full bg-[#c5ffc8]/60 text-[#1f7a3a]"><CheckCircle size={36} weight="fill" aria-hidden="true" /></span>
    <h1 ref={headingRef} tabIndex={-1} className={cx(tH1, 'outline-none')}>Request received</h1>
    <div className="w-full rounded-2xl border border-line bg-soft p-4 min-[720px]:p-5"><p className="text-[13px] text-[#6b6867]">Your repair number</p><p className="text-[28px] leading-tight tabular-nums">#REP-{done.ticket}</p><p className="mt-1 text-[13px] text-[#6b6867]">Due about {done.due}, we confirm after inspection</p></div>
    <p className="text-[14px] leading-5 text-[#44484c]">Thanks {done.customer.split(' ')[0]}. Your request for the {done.device} is with our technicians.</p>
    <div className="w-full rounded-2xl border border-line p-4 text-start min-[720px]:p-5"><h2 className={cx(tH2, 'mb-3')}>What happens next</h2>
      <ol className="flex flex-col gap-3">{['Bring the phone in to the shop.', 'We inspect it and quote a price.', 'We start only when you agree.'].map((text, index) => <li key={text} className="flex items-center gap-3 text-[14px] text-[#44484c]"><NumberDot n={index + 1} />{text}</li>)}</ol></div>
    <div className="w-full rounded-2xl border border-line p-4 text-start min-[720px]:p-5"><h2 className={cx(tH2, 'mb-3')}>Visit or call us</h2><ShopContact shop={shop} /></div>
    <div className="flex w-full flex-col gap-2">
      {shop.whatsapp
        ? <a className={sBtnLight} href={waLink(shop.whatsapp, `Hi, I booked repair #REP-${done.ticket} for my ${done.device}.`)} target="_blank" rel="noreferrer">Message us on WhatsApp</a>
        : <p className="text-[14px] text-[#6b6867]">{PLACEHOLDER.whatsapp}</p> /* PLACEHOLDER: replace by filling Settings */}
      <a href={href()} className={sBtnLight}>Back to the shop</a>
      <button type="button" onClick={reset} className="min-h-10 text-[14px] underline">Book another</button>
    </div>
  </div></div>;

  return <div className={pageWrap}>
    <div className={cx('mx-auto max-w-[1048px] transition-opacity duration-150 motion-reduce:transition-none', leaving && 'opacity-0')}>
    <div className="grid items-start gap-8 min-[960px]:grid-cols-[minmax(0,1fr)_320px] min-[960px]:gap-8 min-[1100px]:grid-cols-[minmax(0,640px)_360px] min-[1100px]:gap-8">
      <div className="min-w-0">
    <header className="mb-6 flex max-w-[560px] flex-col gap-2">
      <h1 id="repair-title" className={tH1}>Book a repair</h1>
      <p className="text-[14px] leading-5 text-[#44484c]">We inspect your phone, quote a price and only start when you agree.</p>
    </header>
      <form onSubmit={submit} noValidate className="flex flex-col">
        <fieldset aria-labelledby="repair-s1" className={cx(group, locked && 'pointer-events-none opacity-70')}>
          <StepHead id="repair-s1" title="Your details" hint="So we can reach you about the price." />
          <div className="grid gap-3 min-[720px]:grid-cols-2">
            <label className={label}>Your name<input {...fieldProps('customer')} name="customer" className={cx(sField, bad('customer'))} value={form.customer} onChange={event => set('customer', event.target.value)} placeholder="Your full name" autoComplete="name" />{fieldError('customer')}</label>
            <label className={label}>Phone number<input {...fieldProps('phone')} name="phone" dir="ltr" className={cx(sField, bad('phone'))} type="tel" inputMode="tel" value={form.phone} onChange={event => set('phone', event.target.value)} placeholder="07X XXX XXXX" autoComplete="tel" />
              <span id="repair-phone-hint" className="text-[13px] text-[#6b6867]">We call or WhatsApp you on this number</span>{fieldError('phone')}</label>
          </div>
        </fieldset>

        <fieldset aria-labelledby="repair-s2" className={cx(group, busy && 'pointer-events-none opacity-70')}>
          <StepHead id="repair-s2" title="Your phone" hint="Search the list or type your own." />
          <ModelPicker id="repair-device" label="Phone model" value={form.device} onChange={value => set('device', value)} error={fieldError('device')} errorId="repair-device-error" placeholder="Search or pick your phone" />
        </fieldset>

        <fieldset aria-labelledby="repair-s3" className={cx(group, busy && 'pointer-events-none opacity-70')}>
          <StepHead id="repair-s3" title="What is wrong?" hint="Pick all that apply, then add details." />
          <div role="group" aria-labelledby="repair-s3" className="grid grid-cols-2 gap-2 min-[720px]:grid-cols-3">
            {COMMON.map(item => <IssueTile key={item} label={item} on={form.issue.includes(item)} onClick={() => toggleChip(item)} />)}
          </div>
          <label className={cx(label, 'mt-3')}>Tell us more
            <textarea {...fieldProps('issue')} name="issue" className={cx(sArea, bad('issue'))} value={form.issue} onChange={event => set('issue', event.target.value)} placeholder="Describe the problem" />
            <span className="text-[13px] text-[#6b6867]">Anything we should know, like when it started.</span>{fieldError('issue')}</label>
        </fieldset>

        <input className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={event => set('website', event.target.value)} />

        <div className="flex flex-col gap-3">
          {error && <p role="alert" className="flex gap-2 rounded-xl bg-[#ffdad5]/70 p-3 text-[14px] text-[#8c1d18]"><Warning size={18} aria-hidden="true" className="shrink-0" /><span>{error}{limited && ((shop.whatsapp || shop.phone)
            ? <span className="mt-1 flex flex-wrap gap-x-4">{shop.whatsapp && <a className="underline" href={waLink(shop.whatsapp, 'Hi, I would like to book a repair.')} target="_blank" rel="noreferrer">Message us on WhatsApp</a>}{shop.phone && <a className="underline" href={`tel:${tel}`}>Call <span dir="ltr">{shop.phone}</span></a>}</span>
            : <span className="mt-1 block">{/* PLACEHOLDER: replace by filling Settings */}{PLACEHOLDER.whatsapp} / <span dir="ltr">{PLACEHOLDER.phone}</span>. Please try again in a few minutes.</span>)}</span></p>}
          <button className={cx(sBtnDark, 'w-full transition-colors duration-200')} style={sent ? { backgroundColor: '#1f7a3a', opacity: 1 } : undefined} disabled={locked} aria-busy={busy || undefined}>
            {sent ? <span key="sent" className="inline-flex items-center gap-2 animate-repair-fade"><CheckCircle size={20} weight="fill" aria-hidden="true" className="animate-repair-pop motion-reduce:animate-none" />Request sent</span>
              : busy ? <span key="busy" className="inline-flex items-center gap-2 animate-repair-fade"><CircleNotch size={18} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />Sending...</span>
              : <span key="idle" className="inline-flex items-center gap-2 animate-repair-fade"><Wrench size={18} aria-hidden="true" />Book repair</span>}
          </button>
          <span role="status" aria-live="polite" className="sr-only">{sent ? 'Request sent' : busy ? 'Sending' : ''}</span>
          <p className="text-center text-[14px] text-[#6b6867]">Pay at the shop. No payment now.</p>
        </div>
      </form>
      <section aria-labelledby="repair-contact" className="mt-6 rounded-2xl border border-line bg-white p-4 min-[960px]:hidden">
        <h2 id="repair-contact" className={cx(tH2, 'mb-3')}>Visit or call us</h2>
        <ShopContact shop={shop} variant="card" />
      </section>

      </div>
      <aside aria-labelledby="repair-aside" className="hidden min-[960px]:flex min-[960px]:flex-col min-[960px]:gap-4 min-[1100px]:sticky min-[1100px]:top-24">
        <div className="rounded-2xl border border-line bg-soft p-5">
          <h2 id="repair-aside" className={cx(tH2, 'mb-4')}>How it works</h2>
          <ol className="relative flex flex-col gap-6">{STEPS.map(([title, detail], index) => <li key={title} className="relative flex gap-3">
            <span aria-hidden="true" className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-gold bg-gold-soft text-[13px] text-ink">{index + 1}</span>
            <div><p className="text-[14px] leading-5 text-ink">{title}</p><p className="text-[13px] leading-5 text-[#6b6867]">{detail}</p></div>
            {index < STEPS.length - 1 && <span aria-hidden="true" className="absolute start-[15.5px] top-8 -bottom-6 w-px bg-line" />}
          </li>)}</ol>
          <p className="mt-4 border-t border-line pt-4 text-[13px] text-[#6b6867]">Pay at the shop. No payment now.</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <h3 className={cx(tH2, 'mb-3')}>Visit or call us</h3>
          <ShopContact shop={shop} variant="card" />
        </div>
      </aside>
    </div>
    </div>
  </div>;
}
