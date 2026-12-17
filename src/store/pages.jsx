import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, MagnifyingGlass, MapPin, Phone, SlidersHorizontal, SquaresFour, Wrench, WhatsappLogo } from '@phosphor-icons/react';
import { href, heroImage, startingPrice, useStore } from './StoreContext';
import { Notice, ProductCard, categoryIcon, pageWrap, sField, sBtnDark, sBtnLight, tH1, tH2 } from './parts';
import { ActiveChips, EMPTY_FILTERS, FilterPanel, FilterSheet, computeFacets, countActive, filterProducts, filtersFromParams, filtersToParams } from './ShopFilters';
import { cx } from '../ui';
import { navigate } from '../router';
import { waLink } from '../utils/whatsapp';
import { money } from '../utils/money';

export const useTitle = title => useEffect(() => { document.title = title; }, [title]);

const Section = ({ title, link, children, className = '' }) => <section className={cx('flex flex-col gap-4', className)}>
  <div className="flex items-end justify-between gap-3"><h2 className={tH2}>{title}</h2>{link && <a href={link[0]} className="flex items-center gap-1 text-[14px] text-gold-dark hover:underline">{link[1]} <ArrowRight size={14} /></a>}</div>
  {children}
</section>;

const Grid = ({ children }) => <div className="grid grid-cols-2 gap-3 min-[720px]:grid-cols-3 min-[720px]:gap-4 min-[1000px]:grid-cols-4">{children}</div>;
const Skeleton = () => <Grid>{Array.from({ length: 8 }, (_, index) => <div key={index} className="flex animate-pulse flex-col gap-3 rounded-2xl border border-line p-3"><div className="aspect-square rounded-xl bg-soft" /><div className="h-4 w-2/3 rounded bg-soft" /><div className="h-4 w-1/3 rounded bg-soft" /></div>)}</Grid>;

export function Home() {
  const { shop, products, loading, failed, reload } = useStore();
  useTitle(`${shop.name} - Mobile phones, accessories & repairs`);
  const categories = useMemo(() => { const map = new Map(); products.forEach(product => map.set(product.category, (map.get(product.category) || 0) + 1)); return [...map]; }, [products]);
  const featured = products.find(product => heroImage(product));
  return <div className={cx(pageWrap, 'flex flex-col gap-6 min-[720px]:gap-8')}>
    <section className="grid items-center gap-6 overflow-hidden rounded-3xl bg-ink p-6 text-white min-[860px]:grid-cols-[1.2fr_1fr] min-[860px]:p-8">
      <div className="flex flex-col items-start gap-4">
        <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] uppercase tracking-[.08em] text-gold">Phones · Accessories · Repairs</span>
        <h1 className="text-[28px] font-normal leading-tight min-[720px]:text-[34px]">{shop.tagline || 'The phone you want, from a shop you can trust.'}</h1>
        <p className="max-w-[460px] text-[14px] leading-6 text-white/70">Browse phones, cases, chargers and audio. Place your order here and we confirm it on WhatsApp - pay on delivery or when you collect.</p>
        <div className="flex flex-wrap gap-3"><a href={href('shop')} className={cx(sBtnLight, 'border-0')}>Shop now <ArrowRight size={16} /></a>{shop.whatsapp && <a href={waLink(shop.whatsapp, 'Hi, I have a question')} target="_blank" rel="noreferrer" className={cx(sBtnLight, '!border-white/25 !bg-transparent !text-white hover:!bg-white/10')}><WhatsappLogo size={18} /> Order on WhatsApp</a>}</div>
      </div>
      <div className="hidden min-[860px]:block">
        {featured && <a href={href(`product/${featured.id}`)} className="ml-auto block w-full max-w-[340px] rounded-3xl bg-white p-4 text-ink">
          <img src={heroImage(featured)} alt={featured.name} className="aspect-square w-full rounded-2xl object-cover" />
          <div className="mt-3 flex items-center justify-between gap-2 px-1"><span title={featured.name} className="min-w-0 truncate text-[14px]">{featured.name}</span><span className="shrink-0 text-[14px] tabular-nums">{money.format(startingPrice(featured))}</span></div>
        </a>}
      </div>
    </section>

    {failed && <Notice title="We could not load the shop" text="Check your connection and try again."><button className={sBtnDark} onClick={reload}>Try again</button></Notice>}

    {categories.length > 1 && <Section title="Shop by category" className="order-3 min-[720px]:order-2">
      <div className="grid grid-cols-2 gap-3 min-[720px]:grid-cols-4 min-[720px]:gap-4">
        {categories.map(([name, total]) => { const Icon = categoryIcon(name); return <a key={name} href={href('shop', { cat: name })} className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-3 transition hover:border-[#bdb9b7]">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-soft transition group-hover:bg-gold/15"><Icon size={22} /></span>
          <span className="flex min-w-0 flex-col"><span className="truncate text-[14px]">{name}</span><small className="text-[12px] text-muted">{total} {total === 1 ? 'product' : 'products'}</small></span>
        </a>; })}
      </div>
    </Section>}

    <Section title="Latest products" className="order-2 min-[720px]:order-3" link={[href('shop'), 'View all']}>
      {loading ? <Skeleton /> : products.length ? <Grid>{products.slice(0, 8).map(product => <ProductCard key={product.id} product={product} />)}</Grid> : !failed && <Notice title="Products coming soon" text="We are updating the shop. Message us on WhatsApp to ask about anything in stock." />}
    </Section>

    <section className="order-4 flex flex-col items-start gap-3 rounded-3xl bg-gold-soft p-6 min-[720px]:flex-row min-[720px]:items-center min-[720px]:justify-between min-[720px]:p-8">
      <div className="flex flex-col gap-2"><h2 className={tH2}>Cracked screen? Battery dying?</h2><p className="max-w-[520px] text-[14px] leading-5 text-[#4a3b10]">Tell us what is wrong and we will get your phone looked at. Book online, then drop it in.</p></div>
      <a href={href('repair')} className={sBtnDark}><Wrench size={17} /> Book a repair</a>
    </section>
  </div>;
}

const SORTS = { new: 'Newest', 'price-asc': 'Price: low to high', 'price-desc': 'Price: high to low', name: 'Name A-Z' };
const PAGE_SIZE = 24;
const COLS_KEY = 'dmobile.shop.cols';
const COL_CLASS = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 min-[720px]:grid-cols-3',
  4: 'grid-cols-2 min-[720px]:grid-cols-4',
  5: 'grid-cols-2 min-[720px]:grid-cols-4 min-[1100px]:grid-cols-5',
};
const readCols = () => { try { const value = Number(localStorage.getItem(COLS_KEY)); return [2, 3, 4, 5].includes(value) ? value : 2; } catch { return 2; } };
// Columns allowed by viewport width: under 720 always 2, 720-1099 up to 4, 1100+ up to 5.
function useMaxCols() {
  const compute = () => (typeof window === 'undefined' ? 2 : window.innerWidth >= 1100 ? 5 : window.innerWidth >= 720 ? 4 : 2);
  const [max, setMax] = useState(compute);
  useEffect(() => { const on = () => setMax(compute()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return max;
}
const ShopGrid = ({ cols, children }) => <div className={cx('grid gap-3 min-[720px]:gap-4', COL_CLASS[cols])}>{children}</div>;
const ShopSkeleton = ({ cols }) => <ShopGrid cols={cols}>{Array.from({ length: 6 }, (_, index) => <div key={index} className="flex animate-pulse flex-col gap-3 rounded-2xl border border-line p-3"><div className="aspect-square rounded-xl bg-soft" /><div className="h-4 w-2/3 rounded bg-soft" /><div className="h-4 w-1/3 rounded bg-soft" /></div>)}</ShopGrid>;

function ColsChooser({ value, max, onChange }) {
  return <div role="group" aria-label="Products per row" className="hidden h-9 items-center gap-1 rounded-lg border border-line bg-white p-1 min-[720px]:flex">
    {[2, 3, 4, 5].filter(n => n <= max).map(n => <button key={n} type="button" aria-pressed={value === n} aria-label={`${n} per row`} onClick={() => onChange(n)} className={cx('flex h-full min-w-10 items-center justify-center gap-1 rounded-md border border-transparent px-2 text-[13px] outline-none focus-visible:border-gold', value === n ? 'bg-ink text-white' : 'text-ink hover:bg-soft')}><SquaresFour size={14} aria-hidden="true" />{n}</button>)}
  </div>;
}

export function Shop() {
  const { route, products, loading, failed, reload, shop } = useStore();
  const { q = '', sort = 'new' } = route.params;
  const applied = useMemo(() => filtersFromParams(route.params), [route.params]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const filterButton = useRef(null);
  const [colPref, setColPref] = useState(readCols);
  const maxCols = useMaxCols();
  const cols = Math.min(colPref, maxCols);
  const chooseCols = n => { setColPref(n); try { localStorage.setItem(COLS_KEY, String(n)); } catch { /* storage unavailable */ } };
  useTitle(`${applied.cat || 'Shop'} - ${shop.name}`);
  const facets = useMemo(() => computeFacets(products, applied, q), [products, applied, q]);
  const shown = useMemo(() => {
    const list = filterProducts(products, applied, q);
    const sorters = { 'price-asc': (a, b) => startingPrice(a) - startingPrice(b), 'price-desc': (a, b) => startingPrice(b) - startingPrice(a), name: (a, b) => a.name.localeCompare(b.name) };
    return sorters[sort] ? [...list].sort(sorters[sort]) : list;
  }, [products, applied, q, sort]);
  useEffect(() => setVisible(PAGE_SIZE), [route.search, route.params]);
  const go = (filters, extra = {}, options) => navigate(href('shop', { ...filtersToParams(filters), q, sort: sort === 'new' ? '' : sort, ...extra }), options);
  const change = (patch, options) => go({ ...applied, ...patch }, {}, options);
  const clearAll = () => go(EMPTY_FILTERS);
  const closeSheet = useCallback(() => { setSheetOpen(false); filterButton.current?.focus(); }, []);
  const active = countActive(applied);
  const ready = !failed && !loading && products.length > 0;
  const total = shown.length;
  const page = shown.slice(0, visible);
  const heading = q ? `Results for "${q}"` : applied.cat || 'All products';
  return <div className={cx(pageWrap, ready && 'min-[1100px]:grid min-[1100px]:grid-cols-[260px_minmax(0,1fr)] min-[1100px]:gap-8')}>
    {(ready || loading) && <aside aria-label="Filters" className="sticky top-[88px] hidden max-h-[calc(100vh-104px)] self-start overflow-y-auto rounded-2xl border border-line bg-soft p-4 min-[1100px]:block">
      {loading ? <div className="flex flex-col gap-3">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-24 animate-pulse rounded-xl bg-white" />)}</div>
        : <FilterPanel value={applied} facets={facets} onChange={change} onClear={clearAll} />}
    </aside>}
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className={tH1}>{heading}</h1><p className="text-[13px] text-muted" aria-live="polite" aria-atomic="true">{loading ? 'Loading...' : ready ? `${total} ${total === 1 ? 'product' : 'products'}` : ''}</p></div>
        <div className="flex items-center gap-2">
          {ready && <ColsChooser value={cols} max={maxCols} onChange={chooseCols} />}
          {ready && <button ref={filterButton} type="button" onClick={() => setSheetOpen(true)} className="flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-[14px] outline-none hover:bg-soft focus-visible:border-gold min-[1100px]:hidden"><SlidersHorizontal size={16} />Filters{active > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-ink px-1 text-[12px] text-white">{active}</span>}</button>}
          <label className="flex items-center gap-2 text-[13px] text-muted"><span className="hidden min-[720px]:inline">Sort</span>
            <select aria-label="Sort" value={sort} onChange={event => navigate(href('shop', { ...filtersToParams(applied), q, sort: event.target.value === 'new' ? '' : event.target.value }))} className={cx(sField, '!w-auto')}>{Object.entries(SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
          </label>
        </div>
      </div>
      {ready && <ActiveChips value={applied} onChange={change} onClear={clearAll} />}
      {failed ? <Notice title="We could not load the shop" text="Check your connection and try again."><button className={sBtnDark} onClick={reload}>Try again</button></Notice>
        : loading ? <ShopSkeleton cols={cols} />
        : !products.length ? <Notice title="Our shop is getting ready" text="New products are being added. Message us on WhatsApp to ask what is in stock."><a href={href('about')} className={sBtnDark}>Contact us</a></Notice>
        : total ? <>
          <ShopGrid cols={cols}>{page.map(product => <ProductCard key={product.id} product={product} dense={cols >= 4} />)}</ShopGrid>
          <div className="flex flex-col items-center gap-3">
            <p className="text-[13px] text-[#6b6867]" aria-live="polite">Showing {page.length} of {total}</p>
            {page.length < total && <button type="button" className={cx(sBtnLight, 'w-full min-[720px]:w-auto')} onClick={() => setVisible(count => count + PAGE_SIZE)}>Load more</button>}
          </div>
        </>
        : <Notice icon={<MagnifyingGlass size={26} />} title="No products match these filters." text="Remove a filter above, or clear them all."><button className={sBtnDark} onClick={clearAll}>Clear filters</button></Notice>}
    </div>
    {ready && <FilterSheet open={sheetOpen} onClose={closeSheet} applied={applied} products={products} q={q} onApply={draft => { setSheetOpen(false); go(draft); filterButton.current?.focus(); }} />}
  </div>;
}

export function About() {
  const { shop } = useStore();
  useTitle(`Contact - ${shop.name}`);
  const maps = shop.mapsUrl || (shop.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}` : '');
  const embed = shop.address ? `https://www.google.com/maps?q=${encodeURIComponent(shop.address)}&output=embed` : '';
  return <div className={cx(pageWrap, 'flex max-w-[1048px] flex-col gap-6 min-[720px]:gap-8')}>
    <div className="flex max-w-[620px] flex-col gap-1"><h1 className={tH1}>Contact &amp; location</h1><p className="text-[14px] leading-5 text-muted">Message us about products, orders or repairs, or use the map to find the shop.</p></div>
    <div className="grid gap-4 min-[960px]:grid-cols-[360px_minmax(0,1fr)] min-[960px]:gap-8">
      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 min-[720px]:p-6">
        <div className="flex flex-col gap-1"><h2 className={tH2}>Talk to us</h2><p className="text-[13px] leading-5 text-muted">The quickest way to ask about stock, an order or a repair.</p></div>
        <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e9f7ef] text-[#16824b]"><WhatsappLogo size={22} /></span><span className="flex min-w-0 flex-col"><span className="text-[12px] text-muted">WhatsApp</span><span className="text-[14px]">{shop.whatsapp}</span></span></div>
        <a href={waLink(shop.whatsapp, 'Hi, I have a question')} target="_blank" rel="noreferrer" className={cx(sBtnDark, 'w-full')}><WhatsappLogo size={18} /> Chat on WhatsApp</a>
        <div className="h-px bg-line" />
        <div className="flex flex-col gap-1"><h2 className={tH2}>Visit the shop</h2><p className="text-[13px] leading-5 text-muted">{shop.address || 'Open the shop location in Google Maps for directions.'}</p></div>
        {maps && <a href={maps} target="_blank" rel="noreferrer" className={cx(sBtnLight, 'w-full')}><MapPin size={18} /> Get directions</a>}
        <a href={href('repair')} className={cx(sBtnLight, 'w-full')}><Wrench size={17} /> Book a repair</a>
      </section>
      <section className="overflow-hidden rounded-2xl border border-line bg-soft" aria-label="Shop location map">
        {embed ? <iframe title={`${shop.name} location`} src={embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-[320px] w-full border-0 min-[960px]:h-[400px]" />
          : <div className="relative grid h-[320px] place-items-center overflow-hidden bg-[linear-gradient(90deg,transparent_23px,#dedbd8_24px,transparent_25px),linear-gradient(transparent_23px,#dedbd8_24px,transparent_25px)] bg-[size:48px_48px] p-6 text-center min-[960px]:h-[400px]"><div className="absolute inset-0 bg-gradient-to-br from-white/20 to-soft/80" /><div className="relative flex max-w-[300px] flex-col items-center gap-3 rounded-2xl border border-line bg-white p-6 shadow-sm"><span className="grid size-12 place-items-center rounded-full bg-gold-soft text-gold-dark"><MapPin size={26} /></span><h2 className={tH2}>Find {shop.name}</h2><p className="text-[13px] leading-5 text-muted">Open the live Google Map to see the exact shop location and start directions.</p>{maps && <a href={maps} target="_blank" rel="noreferrer" className={sBtnDark}>Open Google Maps <ArrowRight size={16} /></a>}</div></div>}
        <div className="flex items-center justify-between gap-3 border-t border-line bg-white p-4"><span className="text-[13px] text-muted">Shop location</span>{maps && <a href={maps} target="_blank" rel="noreferrer" className="text-[14px] text-gold-dark hover:underline">Open in Google Maps</a>}</div>
      </section>
    </div>
  </div>;
}
