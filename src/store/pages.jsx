import React, { useEffect, useMemo } from 'react';
import { ArrowRight, MagnifyingGlass, MapPin, Phone, SquaresFour, Wrench, WhatsappLogo } from '@phosphor-icons/react';
import { href, heroImage, startingPrice, useStore } from './StoreContext';
import { Notice, Perks, ProductCard, categoryIcon, sBtnDark, sBtnLight, shell } from './parts';
import { cx } from '../ui';
import { navigate } from '../router';
import { waLink } from '../utils/whatsapp';
import { money } from '../utils/money';

export const useTitle = title => useEffect(() => { document.title = title; }, [title]);

const Section = ({ title, link, children }) => <section className="flex flex-col gap-4">
  <div className="flex items-end justify-between gap-3"><h2 className="text-[24px] font-bold tracking-[-.02em] min-[720px]:text-[28px]">{title}</h2>{link && <a href={link[0]} className="flex items-center gap-1 text-[14px] text-gold-dark hover:underline">{link[1]} <ArrowRight size={14} /></a>}</div>
  {children}
</section>;

const Grid = ({ children }) => <div className="grid grid-cols-2 gap-3 min-[720px]:grid-cols-3 min-[720px]:gap-4 min-[1000px]:grid-cols-4">{children}</div>;
const Skeleton = () => <Grid>{Array.from({ length: 8 }, (_, index) => <div key={index} className="flex animate-pulse flex-col gap-3 rounded-2xl border border-line p-3"><div className="aspect-square rounded-xl bg-soft" /><div className="h-4 w-2/3 rounded bg-soft" /><div className="h-4 w-1/3 rounded bg-soft" /></div>)}</Grid>;

export function Home() {
  const { shop, products, loading, failed, reload } = useStore();
  useTitle(`${shop.name} - Mobile phones, accessories & repairs`);
  const categories = useMemo(() => { const map = new Map(); products.forEach(product => map.set(product.category, (map.get(product.category) || 0) + 1)); return [...map]; }, [products]);
  const featured = products.find(product => heroImage(product));
  return <div className={cx(shell, 'flex flex-col gap-12 pt-6 min-[720px]:pt-10')}>
    <section className="grid items-center gap-6 overflow-hidden rounded-[28px] bg-ink p-6 text-white min-[860px]:grid-cols-[1.2fr_1fr] min-[860px]:p-12">
      <div className="flex flex-col items-start gap-4">
        <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] uppercase tracking-[.08em] text-gold">Phones · Accessories · Repairs</span>
        <h1 className="text-[34px] font-bold leading-[1.05] tracking-[-.03em] min-[720px]:text-[52px]">{shop.tagline || 'The phone you want, from a shop you can trust.'}</h1>
        <p className="max-w-[460px] text-[16px] leading-7 text-white/70">Browse phones, cases, chargers and audio. Place your order here and we confirm it on WhatsApp - pay on delivery or when you collect.</p>
        <div className="mt-1 flex flex-wrap gap-3"><a href={href('shop')} className={cx(sBtnLight, 'border-0')}>Shop now <ArrowRight size={16} /></a><a href={href('repair')} className={cx(sBtnLight, '!border-white/25 !bg-transparent !text-white hover:!bg-white/10')}><Wrench size={17} /> Book a repair</a></div>
      </div>
      <div className="hidden min-[860px]:block">
        {featured && <a href={href(`product/${featured.id}`)} className="ml-auto block w-full max-w-[340px] rotate-[2deg] rounded-3xl bg-white p-4 text-ink shadow-[0_30px_60px_rgba(0,0,0,.35)] transition hover:rotate-0">
          <img src={heroImage(featured)} alt={featured.name} className="aspect-square w-full rounded-2xl object-cover" />
          <div className="mt-3 flex items-center justify-between gap-2 px-1"><b className="truncate text-[15px] font-medium">{featured.name}</b><span className="shrink-0 text-[14px] tabular-nums">{money.format(startingPrice(featured))}</span></div>
        </a>}
      </div>
    </section>

    <Perks />

    {failed && <Notice title="We could not load the shop" text="Check your connection and try again."><button className={sBtnDark} onClick={reload}>Try again</button></Notice>}

    {categories.length > 0 && <Section title="Shop by category">
      <div className="grid grid-cols-2 gap-3 min-[720px]:grid-cols-4">
        {categories.map(([name, total]) => { const Icon = categoryIcon(name); return <a key={name} href={href('shop', { cat: name })} className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-4 transition hover:border-[#bdb9b7] hover:shadow-[0_10px_28px_rgba(17,19,21,.08)]">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft transition group-hover:bg-gold/15"><Icon size={24} /></span>
          <span className="flex min-w-0 flex-col"><b className="truncate text-[15px] font-medium">{name}</b><small className="text-[12px] text-muted">{total} {total === 1 ? 'product' : 'products'}</small></span>
        </a>; })}
      </div>
    </Section>}

    <Section title="New arrivals" link={[href('shop'), 'View all']}>
      {loading ? <Skeleton /> : products.length ? <Grid>{products.slice(0, 8).map(product => <ProductCard key={product.id} product={product} />)}</Grid> : !failed && <Notice title="Products coming soon" text="We are updating the shop. Message us on WhatsApp to ask about anything in stock." />}
    </Section>

    <section className="flex flex-col items-start gap-3 rounded-[28px] bg-[#fff5d8] p-6 min-[720px]:flex-row min-[720px]:items-center min-[720px]:justify-between min-[720px]:p-10">
      <div className="flex flex-col gap-1.5"><h2 className="text-[24px] font-bold tracking-[-.02em] min-[720px]:text-[28px]">Cracked screen? Battery dying?</h2><p className="max-w-[520px] text-[15px] leading-6 text-[#4a3b10]">Tell us what is wrong and we will get your phone looked at. Book online, then drop it in.</p></div>
      <a href={href('repair')} className={sBtnDark}><Wrench size={17} /> Book a repair</a>
    </section>
  </div>;
}

const SORTS = { new: 'Newest', 'price-asc': 'Price: low to high', 'price-desc': 'Price: high to low', name: 'Name A-Z' };

export function Shop() {
  const { route, products, loading, failed, reload, shop } = useStore();
  const { cat = '', brand = '', q = '', sort = 'new' } = route.params;
  useTitle(`${cat || 'Shop'} - ${shop.name}`);
  const categories = useMemo(() => [...new Set(products.map(product => product.category))].sort(), [products]);
  const brands = useMemo(() => [...new Set(products.filter(product => !cat || product.category === cat).map(product => product.brand).filter(Boolean))].sort(), [products, cat]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = products.filter(product => (!cat || product.category === cat) && (!brand || product.brand === brand)
      && (!needle || `${product.name} ${product.brand} ${product.category} ${product.variants.map(variant => variant.label).join(' ')}`.toLowerCase().includes(needle)));
    const sorters = { 'price-asc': (a, b) => startingPrice(a) - startingPrice(b), 'price-desc': (a, b) => startingPrice(b) - startingPrice(a), name: (a, b) => a.name.localeCompare(b.name) };
    return sorters[sort] ? [...list].sort(sorters[sort]) : list;
  }, [products, cat, brand, q, sort]);
  const set = (patch, extra) => { navigate(href('shop', { cat, brand, q, sort: sort === 'new' ? '' : sort, ...patch, ...extra })); };
  const chip = (active, onClick, label) => <button key={label} onClick={onClick} className={cx('shrink-0 rounded-full border px-4 py-2 text-[13.5px] transition active:scale-95', active ? 'border-ink bg-ink text-white' : 'border-line bg-white text-[#44484c] hover:bg-soft')}>{label}</button>;
  return <div className={cx(shell, 'flex flex-col gap-5 pt-6 min-[720px]:pt-8')}>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-[28px] font-bold tracking-[-.02em] min-[720px]:text-[34px]">{q ? `Results for "${q}"` : cat || 'All products'}</h1><p className="text-[14px] text-muted">{loading ? 'Loading...' : `${shown.length} ${shown.length === 1 ? 'product' : 'products'}`}</p></div>
      <label className="flex items-center gap-2 text-[13px] text-muted">Sort
        <select value={sort} onChange={event => set({ sort: event.target.value === 'new' ? '' : event.target.value })} className="h-10 rounded-full border border-line bg-white px-3 text-[14px] text-ink outline-none focus:border-gold">{Object.entries(SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
      </label>
    </div>
    <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      {chip(!cat, () => set({ cat: '', brand: '' }), 'All')}
      {categories.map(name => chip(cat === name, () => set({ cat: name, brand: '' }), name))}
    </div>
    {brands.length > 1 && <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"><span className="shrink-0 text-[13px] text-muted">Brand</span>{chip(!brand, () => set({ brand: '' }), 'Any')}{brands.map(name => chip(brand === name, () => set({ brand: name }), name))}</div>}
    {failed ? <Notice title="We could not load the shop" text="Check your connection and try again."><button className={sBtnDark} onClick={reload}>Try again</button></Notice>
      : loading ? <Grid>{Array.from({ length: 8 }, (_, index) => <div key={index} className="aspect-[3/4] animate-pulse rounded-2xl bg-soft" />)}</Grid>
      : !products.length ? <Notice title="Our shop is getting ready" text="New products are being added. Message us on WhatsApp to ask what is in stock."><a href={href('about')} className={sBtnDark}>Contact us</a></Notice>
      : shown.length ? <Grid>{shown.map(product => <ProductCard key={product.id} product={product} />)}</Grid>
      : <Notice icon={<MagnifyingGlass size={26} />} title="Nothing found" text="Try a different word, or clear the filters."><button className={sBtnLight} onClick={() => navigate(href('shop'))}>Clear filters</button></Notice>}
  </div>;
}

export function About() {
  const { shop } = useStore();
  useTitle(`Contact - ${shop.name}`);
  const maps = shop.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}` : '';
  const rows = [
    shop.whatsapp && [WhatsappLogo, 'WhatsApp', shop.whatsapp, waLink(shop.whatsapp, 'Hi, I have a question'), '#1f9d55'],
    shop.phone && [Phone, 'Call us', shop.phone, `tel:${shop.phone.replace(/\s/g, '')}`],
    shop.address && [MapPin, 'Visit the shop', shop.address, maps],
  ].filter(Boolean);
  return <div className={cx(shell, 'flex max-w-[760px] flex-col gap-6 pt-8')}>
    <div><h1 className="text-[30px] font-bold tracking-[-.02em]">Contact &amp; location</h1><p className="mt-1 text-[15px] leading-6 text-muted">{shop.tagline || 'We would love to hear from you.'}</p></div>
    {rows.length ? <div className="flex flex-col gap-3">{rows.map(([Icon, label, value, link, color]) => <a key={label} href={link} target="_blank" rel="noreferrer" className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 transition hover:bg-soft"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft"><Icon size={24} style={color ? { color } : undefined} /></span><span className="flex min-w-0 flex-col"><small className="text-[12px] text-muted">{label}</small><b className="text-[15px] font-medium">{value}</b></span></a>)}</div>
      : <Notice icon={<SquaresFour size={26} />} title="Contact details coming soon" text="The shop has not added its phone number or address yet." />}
    <div className="grid gap-3 min-[560px]:grid-cols-2"><a href={href('shop')} className={sBtnDark}>Browse the shop</a><a href={href('repair')} className={sBtnLight}><Wrench size={17} /> Book a repair</a></div>
  </div>;
}
