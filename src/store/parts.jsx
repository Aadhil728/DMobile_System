import React, { useState } from 'react';
import { DeviceMobile, Headphones, MagnifyingGlass, MapPin, Phone, ShoppingBag, SquaresFour, Tag, Wrench, WhatsappLogo, Package, Lightning, Plug, Watch } from '@phosphor-icons/react';
import { href, heroImage, inStock, startingPrice, useStore } from './StoreContext';
import { money } from '../utils/money';
import { waLink } from '../utils/whatsapp';
import { cx } from '../ui';
import { navigate } from '../router';

export const shell = 'mx-auto w-full max-w-[1180px] px-4 min-[720px]:px-6';
export const sBtn = 'inline-flex min-h-[46px] select-none items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[14px] font-medium transition duration-150 active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-50';
export const sBtnDark = `${sBtn} bg-ink text-white hover:bg-[#2b2e31]`;
export const sBtnLight = `${sBtn} border border-line bg-white text-ink hover:bg-soft`;
export const sField = 'h-12 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] text-ink outline-none transition placeholder:text-[#8b8887] focus:border-gold';
export const sLabel = 'flex flex-col gap-1.5 text-[13px] font-medium text-ink';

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

export function ProductCard({ product }) {
  const sold = !inStock(product);
  const priced = product.variants.length > 1 && new Set(product.variants.map(variant => variant.price)).size > 1;
  return <a href={href(`product/${product.id}`)} className="group flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-white p-3 transition duration-200 hover:-translate-y-0.5 hover:border-[#bdb9b7] hover:shadow-[0_10px_28px_rgba(17,19,21,.08)]">
    <div className="relative">
      <ProductImage src={heroImage(product)} name={product.name} className="aspect-square rounded-xl" />
      {sold && <span className="absolute left-2 top-2 rounded-full bg-ink px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[.05em] text-white">Sold out</span>}
    </div>
    <div className="flex min-w-0 flex-col gap-0.5 px-1 pb-1">
      {product.brand && <span className="text-[12px] text-muted">{product.brand}</span>}
      <b className="truncate text-[15px] font-medium leading-5 text-ink">{product.name}</b>
      <span className="mt-1 text-[14px] tabular-nums text-ink">{priced ? 'From ' : ''}{money.format(startingPrice(product))}</span>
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
      <a href={href()} className="flex shrink-0 items-center gap-2.5" aria-label={`${shop.name} home`}>
        <img src={shop.logo} alt="" className="size-10 rounded-lg object-contain" />
        <span className="flex flex-col leading-none"><b className="text-[17px] font-bold tracking-[-.01em]">{shop.name}</b><small className="mt-1 hidden text-[11px] text-muted min-[560px]:block">Mobile phones &amp; accessories</small></span>
      </a>
      <nav className="ml-2 hidden items-center gap-1 min-[860px]:flex">
        {nav.map(([path, label]) => <a key={path} href={href(path)} className={cx('rounded-full px-3.5 py-2 text-[14px] transition hover:bg-soft', here === path ? 'bg-soft font-medium text-ink' : 'text-[#44484c]')}>{label}</a>)}
      </nav>
      <form onSubmit={go} className="ml-auto hidden max-w-[320px] flex-1 items-center gap-2 rounded-full border border-line bg-white px-3.5 transition focus-within:border-gold min-[720px]:flex">
        <MagnifyingGlass size={17} className="text-muted" />
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search phones, cases, chargers" className="h-10 min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[#8b8887]" />
      </form>
      <a href={href('cart')} className="relative ml-auto grid size-11 shrink-0 place-items-center rounded-full bg-soft transition hover:bg-line/60 active:scale-95 min-[720px]:ml-0" aria-label={`Basket, ${count} items`}>
        <ShoppingBag size={22} />
        {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-[20px] place-items-center rounded-full bg-gold px-1 text-[11px] font-bold leading-5 text-ink">{count}</span>}
      </a>
    </div>
    <div className={cx(shell, 'flex items-center gap-2 pb-3 min-[720px]:hidden')}>
      <form onSubmit={go} className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-white px-3.5 focus-within:border-gold">
        <MagnifyingGlass size={17} className="text-muted" />
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search the shop" className="h-10 min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[#8b8887]" />
      </form>
    </div>
    <nav className={cx(shell, 'flex gap-1 overflow-x-auto pb-2 min-[860px]:hidden [scrollbar-width:none]')}>
      {nav.map(([path, label]) => <a key={path} href={href(path)} className={cx('shrink-0 rounded-full px-3.5 py-1.5 text-[13px]', here === path ? 'bg-ink text-white' : 'bg-soft text-[#44484c]')}>{label}</a>)}
    </nav>
  </header>;
}

export function Footer() {
  const { shop } = useStore();
  const maps = shop.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}` : '';
  const head = 'mb-1 text-[11px] uppercase tracking-[.1em] text-white/45';
  const link = 'text-white/75 transition hover:text-gold hover:underline';
  const perks = [[Package, 'Genuine products', 'New and checked phones, accessories'], [Wrench, 'Expert repairs', 'Screens, batteries and more'], [WhatsappLogo, 'Order on WhatsApp', 'We confirm every order with you'], [ShoppingBag, 'Pay on delivery', 'Cash on delivery or pay at the shop']];
  return <footer className="mt-16 bg-ink text-white">
    <div className="border-b border-white/10"><div className={cx(shell, 'grid gap-5 py-7 min-[560px]:grid-cols-2 min-[960px]:grid-cols-4')}>
      {perks.map(([Icon, title, text]) => <div key={title} className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/[.07] text-gold"><Icon size={20} /></span><div className="flex flex-col"><b className="text-[14px] font-medium">{title}</b><small className="text-[12px] leading-5 text-white/55">{text}</small></div></div>)}
    </div></div>
    <div className={cx(shell, 'grid gap-9 py-12 min-[720px]:grid-cols-2 min-[960px]:grid-cols-[1.5fr_1fr_1fr_1.3fr]')}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2.5"><img src={shop.logo} alt="" className="size-10 rounded-lg bg-white object-contain p-0.5" /><b className="text-[17px] font-bold">{shop.name}</b></div>
        <p className="max-w-[340px] text-[14px] leading-6 text-white/65">{shop.tagline || 'Phones, accessories and expert repairs. Order online and we confirm on WhatsApp.'}</p>
        {shop.whatsapp && <a href={waLink(shop.whatsapp, 'Hi, I have a question')} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-2 rounded-lg bg-gold px-4 py-2.5 text-[13px] font-medium text-[#1a1200] transition hover:brightness-110 active:scale-[.97]"><WhatsappLogo size={18} />Chat on WhatsApp</a>}
      </div>
      <div className="flex flex-col gap-2.5 text-[14px]">
        <b className={head}>Shop</b>
        <a className={link} href={href('shop')}>All products</a><a className={link} href={href('shop')}>New arrivals</a><a className={link} href={href('cart')}>Your basket</a><a className={link} href={href('track')}>Track an order</a>
      </div>
      <div className="flex flex-col gap-2.5 text-[14px]">
        <b className={head}>Support</b>
        <a className={link} href={href('repair')}>Book a repair</a><a className={link} href={href('about')}>Contact &amp; location</a><a className={link} href={href('track')}>Order status</a>
      </div>
      <div className="flex flex-col gap-3 text-[14px]">
        <b className={head}>Visit or call us</b>
        {shop.address && <a className={cx(link, 'flex items-start gap-2.5')} href={maps} target="_blank" rel="noreferrer"><MapPin size={18} className="mt-0.5 shrink-0 text-gold" /><span>{shop.address}</span></a>}
        {shop.phone && <a className={cx(link, 'flex items-center gap-2.5')} href={`tel:${shop.phone.replace(/\s/g, '')}`}><Phone size={18} className="text-gold" />{shop.phone}</a>}
        {shop.whatsapp && <a className={cx(link, 'flex items-center gap-2.5')} href={waLink(shop.whatsapp, 'Hi, I have a question')} target="_blank" rel="noreferrer"><WhatsappLogo size={18} className="text-gold" />{shop.whatsapp}</a>}
        {!shop.whatsapp && !shop.phone && !shop.address && <span className="text-white/55">Contact details coming soon.</span>}
      </div>
    </div>
    <div className="border-t border-white/10 py-5"><div className={cx(shell, 'flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[12px] text-white/50')}>
      <span>&copy; {new Date().getFullYear()} {shop.name}. All rights reserved. Prices in LKR.</span>
      <span>Developed by <b className="font-medium text-white/80">Aara Creations</b></span>
      <a href="/admin" className="transition hover:text-gold hover:underline">Staff sign in</a>
    </div></div>
  </footer>;
}

export const Notice = ({ icon, title, text, children }) => <div className="grid place-items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-16 text-center">
  <span className="grid size-14 place-items-center rounded-2xl bg-soft text-muted">{icon || <SquaresFour size={26} />}</span>
  <b className="text-[17px] font-medium">{title}</b>{text && <p className="max-w-[420px] text-[14px] leading-6 text-muted">{text}</p>}{children}
</div>;

export const Perks = () => <div className="grid grid-cols-2 gap-3 min-[860px]:grid-cols-4">
  {[[Package, 'Wide range', 'Phones, cases, chargers and audio'], [Wrench, 'Expert repairs', 'Screens, batteries and more'], [WhatsappLogo, 'Order on WhatsApp', 'We confirm every order'], [Lightning, 'Pay on delivery', 'Or pay when you collect']].map(([Icon, title, text]) =>
    <div key={title} className="flex flex-col gap-1.5 rounded-2xl bg-soft p-4"><Icon size={24} /><b className="text-[14px] font-medium">{title}</b><span className="text-[13px] leading-5 text-muted">{text}</span></div>)}
</div>;
