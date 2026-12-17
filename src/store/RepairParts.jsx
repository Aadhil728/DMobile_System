import React from 'react';
import { Check, MapPin, Phone, Warning, WhatsappLogo } from '@phosphor-icons/react';
import { waLink } from '../utils/whatsapp';
import { cx } from '../ui';
import { tH2 } from './parts';

// PLACEHOLDER: replace by filling Settings (Shop address, Phone, WhatsApp)
export const PLACEHOLDER = { address: 'Shop address - to be added', phone: '07X XXX XXXX', whatsapp: 'WhatsApp number - to be added' };

export function StepHead({ title, hint, id }) {
  return <div className="mb-3 flex flex-col gap-1"><h2 id={id} className={tH2}>{title}</h2><p className="text-[13px] text-[#6b6867]">{hint}</p></div>;
}

export function NumberDot({ n, className }) {
  return <span aria-hidden="true" className={cx('grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[12px] text-white', className)}>{n}</span>;
}

export function FieldError({ id, children }) {
  return <span id={id} className="flex items-center gap-1 text-[13px] text-[#8c1d18]"><Warning size={14} aria-hidden="true" className="shrink-0" />{children}</span>;
}

// Address, phone and WhatsApp. Empty values show a visible placeholder (plain text, not a link).
export function ShopContact({ shop, variant, skipWhatsapp }) {
  const tel = shop.phone ? shop.phone.replace(/\s/g, '') : '';
  const maps = shop.mapsUrl || (shop.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}` : '');
  if (variant === 'card') {
    const base = '-mx-2 flex min-h-10 items-center gap-3 rounded-xl px-2 text-[14px] leading-5';
    const live = cx(base, 'text-ink transition outline-none hover:bg-soft border border-transparent focus-visible:border-gold');
    const empty = cx(base, 'text-[#6b6867]');
    const chip = 'grid size-8 shrink-0 place-items-center rounded-full bg-gold-soft text-ink';
    const chipEmpty = 'grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-line bg-soft text-ink';
    const Row = ({ icon: Icon, value, hrefValue, external, ltr, placeholder }) => {
      if (!value) return <div className={empty}><span className={chipEmpty}><Icon size={18} aria-hidden="true" /></span>{ltr ? <span dir="ltr">{placeholder}</span> : <span>{placeholder}</span>}</div>;
      const text = ltr ? <span dir="ltr">{value}</span> : <span>{value}</span>;
      return hrefValue
        ? <a className={live} href={hrefValue} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}><span className={chip}><Icon size={18} aria-hidden="true" /></span>{text}</a>
        : <div className={cx(base, 'text-ink')}><span className={chip}><Icon size={18} aria-hidden="true" /></span>{text}</div>;
    };
    return <div className="flex flex-col gap-1">
      <Row icon={MapPin} value={shop.address || (maps && 'Open shop location')} hrefValue={maps} external placeholder={PLACEHOLDER.address} />
      <Row icon={Phone} value={shop.phone} hrefValue={`tel:${tel}`} ltr placeholder={PLACEHOLDER.phone} />
      {!skipWhatsapp && <Row icon={WhatsappLogo} value={shop.whatsapp &&'Message us on WhatsApp'} hrefValue={shop.whatsapp ? waLink(shop.whatsapp, 'Hi, I would like to book a repair.') : ''} external placeholder={PLACEHOLDER.whatsapp} />}
    </div>;
  }
  const row = 'flex items-start gap-3 text-[14px] leading-5 text-[#44484c]';
  const icon = 'shrink-0 text-[#6b6867]';
  return <div className="flex flex-col gap-3">
    <p className={row}><MapPin size={18} aria-hidden="true" className={icon} />{maps ? <a className="underline" href={maps} target="_blank" rel="noreferrer">{shop.address || 'Open shop location'}</a> : <span className="text-[#6b6867]">{PLACEHOLDER.address}</span>}</p>
    <p className={row}><Phone size={18} aria-hidden="true" className={icon} />{shop.phone ? <a className="underline" href={`tel:${tel}`}><span dir="ltr">{shop.phone}</span></a> : <span dir="ltr" className="text-[#6b6867]">{PLACEHOLDER.phone}</span>}</p>
    <p className={row}><WhatsappLogo size={18} aria-hidden="true" className={icon} />{shop.whatsapp ? <a className="underline" href={waLink(shop.whatsapp, 'Hi, I would like to book a repair.')} target="_blank" rel="noreferrer">Message us on WhatsApp</a> : <span className="text-[#6b6867]">{PLACEHOLDER.whatsapp}</span>}</p>
  </div>;
}

export function IssueTile({ label, on, onClick }) {
  return <button type="button" aria-pressed={on} onClick={onClick}
    className={cx('flex min-h-10 items-center gap-3 rounded-xl border px-3 py-2 text-left text-[14px] transition hover:bg-soft active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100', on ? 'border-gold bg-gold-soft' : 'border-line bg-white')}>
    <span className="flex-1">{label}</span>
    {on && <Check size={16} aria-hidden="true" className="shrink-0" />}
  </button>;
}
