import React, { useState } from 'react';
import { DeviceMobile, Headphones, MagnifyingGlass, MapPin, Phone, ShoppingBag, SquaresFour, Tag, Wrench, WhatsappLogo, Package, Plug, Watch } from '@phosphor-icons/react';
import { href, heroImage, inStock, startingPrice, useStore } from './StoreContext';
import { money } from '../utils/money';
import { waLink } from '../utils/whatsapp';
import { cx } from '../ui';
import { navigate } from '../router';

export const shell = 'mx-auto w-full max-w-[1180px] px-4 min-[720px]:px-6';
// Storefront scale (staff app keeps its own): text 14 body/inputs/buttons, 13 secondary, 12 captions/pills, 18 h2, 24/28 h1.
// Weight is normal everywhere. Spacing only 4/8/12/16/24/32. Fields 36px high, buttons 40px.
export const tH1 = 'text-[24px] font-normal leading-tight min-[720px]:text-[28px]';
export const tH2 = 'text-[18px] font-normal leading-tight';
export const pageWrap = 'mx-auto w-full max-w-[1180px] px-4 pt-6 min-[720px]:px-6 min-[720px]:pt-8';
export const sBtn = 'inline-flex min-h-10 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-normal leading-5 transition duration-150 active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-50';
export const sBtnDark = `${sBtn} bg-ink text-white hover:bg-[#2b2e31]`;
export const sBtnLight = `${sBtn} border border-line bg-white text-ink hover:bg-soft`;
const fieldBase = 'w-full min-w-0 rounded-lg border border-line bg-white px-3 text-[14px] font-normal leading-5 text-ink outline-none transition placeholder:text-[#6b6867] focus:border-gold';
export const sField = `h-9 ${fieldBase}`;
export const sArea = `min-h-[88px] py-2 ${fieldBase}`;
export const sLabel = 'flex flex-col gap-1.5 text-[13px] font-normal text-ink';

export const categoryIcon = name => {
  const key = String(name).toLowerCase();
  if (/phone|mobile|smart/.test(key)) return DeviceMobile;
  if (/audio|head|ear|speaker|pod/.test(key)) return Headphones;
  if (/charg|cable|power|adapter/.test(key)) return Plug;
  if (/watch|wear/.test(key)) return Watch;
  if (/case|cover|protect|glass/.test(key)) return Package;
  return Tag;
};

export function ProductImage({ src, name, className = '' }) {
  const [broken, setBroken] = useState(false);
  return <div className={cx('grid place-items-center overflow-hidden bg-[#f5f5f6]', className)}>
    {src && !broken ? <img src={src} alt={name} loading="lazy" onError={() => setBroken(true)} className="size-full object-cover" /> : <DeviceMobile size={44} weight="light" className="text-[#b5b2b0]" />}
  </div>;
}

export function ProductCard({ product, dense = false }) {
  const sold = !inStock(product);
  const priced = product.variants.length > 1 && new Set(product.variants.map(variant => variant.price)).size > 1;
  return <a href={href(`product/${product.id}`)} className={cx('group flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-white p-3 transition duration-200 hover:border-[#bdb9b7]', sold && 'opacity-60')}>
    <div className="relative">
      <ProductImage src={heroImage(product)} name={product.name} className="aspect-square rounded-xl" />
      {sold && <span className="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-ink px-2 py-1 text-[12px] uppercase tracking-[.05em] text-white">Sold out</span>}
    </div>
    <div className="flex min-w-0 flex-col gap-1 px-1">
      {product.brand && <span className={cx('truncate text-[#6b6867]', dense ? 'text-[12px]' : 'text-[13px]')}>{product.brand}</span>}
      <span title={product.name} className="truncate text-[14px] leading-5 text-ink">{product.name}</span>
      <span className="break-words text-[14px] leading-5 tabular-nums text-ink">{priced && <span className="text-[13px] font-normal text-[#6b6867]">From </span>}<bdi>{money.format(startingPrice(product))}</bdi></span>
    </div>
  </a>;
}

export function Header() {
  const { shop, count, route } = useStore();
  const [query, setQuery] = useState('');
  const go = event => { event.preventDefault(); navigate(href('shop', { q: query.trim() })); };
  const nav = [['shop', 'Shop'], ['repair', 'Repairs'], ['track', 'Track order'], ['about', 'Contact']];
  const here = route.path[0] || '';
  return <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-md">
    <div className={cx(shell, 'flex items-center gap-3 py-3 min-[720px]:gap-6')}>
      <a href={href()} className="flex shrink-0 items-center gap-2" aria-label={`${shop.name} home`}>
        <img src={shop.logo} alt="" className="size-10 rounded-lg object-contain" />
        <span className="flex flex-col leading-none"><span className="text-[18px] leading-tight">{shop.name}</span><small className="mt-1 hidden text-[12px] text-muted min-[560px]:block">Mobile phones &amp; accessories</small></span>
      </a>
      <nav className="hidden items-center gap-1 min-[860px]:flex">
        {nav.map(([path, label]) => <a key={path} href={href(path)} aria-current={here === path ? 'page' : undefined} className={cx('inline-flex h-9 items-center rounded-full px-3 text-[14px] transition hover:bg-soft', here === path ? 'bg-soft text-ink' : 'text-[#44484c]')}>{label}</a>)}
      </nav>
      <form onSubmit={go} className="ml-auto hidden h-9 max-w-[320px] flex-1 items-center gap-2 rounded-lg border border-line bg-white px-3 transition focus-within:border-gold min-[720px]:flex">
        <MagnifyingGlass size={17} className="text-muted" />
        <input value={query} onChange={event => setQuery(event.target.value)} aria-label="Search the shop" placeholder="Search phones, cases, chargers" className="h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[#6b6867]" />
      </form>
      <a href={href('cart')} className="relative ml-auto grid size-10 shrink-0 place-items-center rounded-full bg-soft transition hover:bg-line/60 active:scale-95 min-[720px]:ml-0" aria-label={`Basket, ${count} items`}>
        <ShoppingBag size={20} />
        {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-gold px-1 text-[12px] leading-5 text-ink">{count}</span>}
      </a>
    </div>
    <div className={cx(shell, 'flex items-center gap-2 pb-3 min-[720px]:hidden')}>
      <form onSubmit={go} className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-white px-3 focus-within:border-gold">
        <MagnifyingGlass size={17} className="text-muted" />
        <input value={query} onChange={event => setQuery(event.target.value)} aria-label="Search the shop" placeholder="Search the shop" className="h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[#6b6867]" />
      </form>
    </div>
    <nav className={cx(shell, 'flex gap-1 overflow-x-auto pb-2 min-[860px]:hidden [scrollbar-width:none]')}>
      {nav.map(([path, label]) => <a key={path} href={href(path)} aria-current={here === path ? 'page' : undefined} className={cx('inline-flex h-8 shrink-0 items-center rounded-full px-3 text-[13px]', here === path ? 'bg-ink text-white' : 'bg-soft text-[#44484c]')}>{label}</a>)}
    </nav>
  </header>;
}

export function Footer() {
  const { shop } = useStore();
  const maps = shop.mapsUrl || (shop.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}` : '');
  const head = 'text-[12px] uppercase tracking-[.1em] text-white/70';
  const link = 'text-white/75 transition hover:text-gold hover:underline';
  const perks = [[Wrench, 'Expert repairs', 'Screens, batteries and more'], [WhatsappLogo, 'Order on WhatsApp', 'We confirm every order with you'], [ShoppingBag, 'Pay on delivery', 'Cash on delivery or pay at the shop']];
  return <footer className="bg-ink text-white">
    <div className="border-b border-white/10"><div className={cx(shell, 'grid gap-4 py-6 min-[560px]:grid-cols-2 min-[960px]:grid-cols-3')}>
      {perks.map(([Icon, title, text]) => <div key={title} className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/[.07] text-gold"><Icon size={20} /></span><div className="flex flex-col"><span className="text-[14px] leading-5">{title}</span><small className="text-[12px] leading-5 text-white/70">{text}</small></div></div>)}
    </div></div>
    <div className={cx(shell, 'grid gap-8 py-8 min-[720px]:grid-cols-2 min-[960px]:grid-cols-[1.5fr_1fr_1fr_1.3fr]')}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2"><img src={shop.logo} alt="" className="size-10 rounded-lg bg-white object-contain p-1" /><span className="text-[18px] leading-tight">{shop.name}</span></div>
        <p className="max-w-[340px] text-[14px] leading-5 text-white/70">{shop.tagline || 'Phones, accessories and expert repairs. Order online and we confirm on WhatsApp.'}</p>
        {shop.whatsapp && <a href={waLink(shop.whatsapp, 'Hi, I have a question')} target="_blank" rel="noreferrer" className={cx(sBtn, 'w-fit bg-gold text-[#1a1200] hover:brightness-110')}><WhatsappLogo size={18} />Chat on WhatsApp</a>}
      </div>
      <div className="flex flex-col gap-2 text-[14px]">
        <span className={head}>Shop</span>
        <a className={link} href={href('shop')}>All products</a><a className={link} href={href('shop')}>Latest products</a><a className={link} href={href('cart')}>Your basket</a><a className={link} href={href('track')}>Track an order</a>
      </div>
      <div className="flex flex-col gap-2 text-[14px]">
        <span className={head}>Support</span>
        <a className={link} href={href('repair')}>Book a repair</a><a className={link} href={href('about')}>Contact &amp; location</a><a className={link} href={href('track')}>Order status</a>
      </div>
      <div className="flex flex-col gap-3 text-[14px]">
        <span className={head}>Visit or call us</span>
        {maps && <a className={cx(link, 'flex items-start gap-2')} href={maps} target="_blank" rel="noreferrer"><MapPin size={18} className="shrink-0 text-gold" /><span>{shop.address || 'Open shop location in Google Maps'}</span></a>}
        {shop.phone && <a className={cx(link, 'flex items-center gap-2')} href={`tel:${shop.phone.replace(/\s/g, '')}`}><Phone size={18} className="text-gold" />{shop.phone}</a>}
        {shop.whatsapp && <a className={cx(link, 'flex items-center gap-2')} href={waLink(shop.whatsapp, 'Hi, I have a question')} target="_blank" rel="noreferrer"><WhatsappLogo size={18} className="text-gold" />{shop.whatsapp}</a>}
        {!shop.whatsapp && !shop.phone && !maps && <span className="text-white/70">Contact details coming soon.</span>}
      </div>
    </div>
    <div className="border-t border-white/10 py-4"><div className={cx(shell, 'flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[12px] text-white/70')}>
      <span>&copy; {new Date().getFullYear()} {shop.name}. All rights reserved.</span>
      <span className="ms-auto">Developed by <span className="text-white/80">Aara Creations</span></span>
    </div></div>
  </footer>;
}

export const Notice = ({ icon, title, text, children }) => <div className="grid place-items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-8 text-center">
  <span className="grid size-12 place-items-center rounded-xl bg-soft text-muted">{icon || <SquaresFour size={26} />}</span>
  <span className={tH2}>{title}</span>{text && <p className="max-w-[420px] text-[14px] leading-5 text-muted">{text}</p>}{children}
</div>;
