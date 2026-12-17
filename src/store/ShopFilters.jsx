import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, X } from '@phosphor-icons/react';
import { inStock, startingPrice } from './StoreContext';
import { sBtnDark, sBtnLight, sField, tH2 } from './parts';
import { cx } from '../ui';
import { money } from '../utils/money';

// Filter state: { cat: string, brands: string[], min: string, max: string, stock: boolean }
// URL: cat=Phones&brand=Apple,Samsung&min=10000&max=90000&stock=1
// Limitation: brand is a comma list, so a brand name that itself contains a comma cannot be selected.
export const EMPTY_FILTERS = { cat: '', brands: [], min: '', max: '', stock: false };

export const filtersFromParams = params => ({
  cat: params.cat || '',
  brands: (params.brand || '').split(',').map(name => name.trim()).filter(Boolean),
  min: /^\d+$/.test(params.min || '') ? params.min : '',
  max: /^\d+$/.test(params.max || '') ? params.max : '',
  stock: params.stock === '1',
});
export const filtersToParams = f => ({ cat: f.cat, brand: f.brands.join(','), min: f.min, max: f.max, stock: f.stock ? '1' : '' });
export const countActive = f => (f.cat ? 1 : 0) + f.brands.length + (f.min || f.max ? 1 : 0) + (f.stock ? 1 : 0);

const searchText = product => `${product.name} ${product.brand} ${product.category} ${product.variants.map(variant => variant.label).join(' ')}`.toLowerCase();
export function filterProducts(products, f, q, { skipCat = false, skipBrand = false } = {}) {
  const needle = (q || '').trim().toLowerCase();
  const min = f.min ? Number(f.min) : null;
  const max = f.max ? Number(f.max) : null;
  return products.filter(product => {
    if (!skipCat && f.cat && product.category !== f.cat) return false;
    if (!skipBrand && f.brands.length && !f.brands.includes(product.brand)) return false;
    if (f.stock && !inStock(product)) return false;
    const price = startingPrice(product);
    if (min !== null && price < min) return false;
    if (max !== null && price > max) return false;
    return !needle || searchText(product).includes(needle);
  });
}

export function computeFacets(products, f, q) {
  const count = (list, key) => { const map = new Map(); list.forEach(product => { const value = product[key]; if (value) map.set(value, (map.get(value) || 0) + 1); }); return [...map].sort((a, b) => a[0].localeCompare(b[0])); };
  const categories = count(filterProducts(products, f, q, { skipCat: true }), 'category');
  const allCategories = new Set(products.map(product => product.category).filter(Boolean));
  const brands = count(filterProducts(products, f, q, { skipBrand: true }), 'brand');
  const allBrands = new Set(products.filter(product => !f.cat || product.category === f.cat).map(product => product.brand).filter(Boolean));
  const prices = products.map(startingPrice).filter(Number.isFinite);
  const distinct = new Set(prices);
  return {
    categories, showCategories: allCategories.size > 1,
    brands: brands.length ? brands : [...allBrands].sort().map(name => [name, 0]), showBrands: allBrands.size > 1,
    low: prices.length ? Math.min(...prices) : 0, high: prices.length ? Math.max(...prices) : 0, showPrice: distinct.size > 1,
  };
}

const group = 'mt-6 min-w-0 first:mt-0';
// The legend keeps fieldset semantics; its inner block carries the full-width underline.
const Legend = ({ children }) => <legend className="w-full p-0"><div className="mb-2 w-full border-b border-line pb-2 text-[14px] text-ink">{children}</div></legend>;
const row = 'flex min-h-10 cursor-pointer items-center gap-3 text-[14px] text-ink';
const countCls = 'ml-auto text-[13px] tabular-nums text-[#6b6867]';

function Radio({ checked, onChange, label, count, name }) {
  return <label className={row}>
    <input type="radio" name={name} checked={checked} onChange={onChange} className="peer sr-only" />
    <span className="grid size-5 shrink-0 place-items-center rounded-full border border-line bg-white peer-checked:border-ink peer-focus-visible:border-gold">{checked && <span className="size-2.5 rounded-full bg-ink" />}</span>
    <span className="min-w-0 truncate">{label}</span>{count !== undefined && <span className={countCls}>{count}</span>}
  </label>;
}

function Box({ checked, onChange, label, count }) {
  return <label className={row}>
    <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
    <span className={cx('grid size-5 shrink-0 place-items-center rounded-md border peer-focus-visible:border-gold', checked ? 'border-ink bg-ink text-white' : 'border-line bg-white')}>{checked && <Check size={14} />}</span>
    <span className="min-w-0 truncate">{label}</span><span className={countCls}>{count}</span>
  </label>;
}

function PriceField({ label, value, placeholder, onCommit }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => { const clean = text.replace(/\D/g, ''); setText(clean); if (clean !== value) onCommit(clean); };
  return <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[13px] text-[#6b6867]">{label}
    <input inputMode="numeric" value={text} placeholder={placeholder} onChange={event => setText(event.target.value)} onBlur={commit} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commit(); } }}
      className={sField} />
  </label>;
}

export function FilterPanel({ value, facets, onChange, onClear, showClear = true }) {
  const [brandQuery, setBrandQuery] = useState('');
  const radioName = useId();
  const manyBrands = facets.brands.length > 8;
  const brandList = manyBrands && brandQuery.trim() ? facets.brands.filter(([name]) => name.toLowerCase().includes(brandQuery.trim().toLowerCase())) : facets.brands;
  const toggleBrand = name => onChange({ brands: value.brands.includes(name) ? value.brands.filter(item => item !== name) : [...value.brands, name] });
  return <div className="flex flex-col">
    {showClear && <div className="mb-4 flex items-center justify-between border-b border-line pb-1"><span className="text-[18px] leading-tight text-ink">Filters</span><button type="button" onClick={onClear} disabled={!countActive(value)} className="min-h-10 px-1 text-[14px] text-[#44484c] underline disabled:opacity-40">Clear all</button></div>}
    {facets.showCategories && <fieldset className={group}><Legend>Category</Legend>
      <Radio name={radioName} checked={!value.cat} onChange={() => onChange({ cat: '', brands: [] })} label="All" />
      {facets.categories.map(([name, total]) => <Radio name={radioName} key={name} checked={value.cat === name} onChange={() => onChange({ cat: name, brands: [] })} label={name} count={total} />)}
    </fieldset>}
    {facets.showBrands && <fieldset className={group}><Legend>Brand</Legend>
      {manyBrands && <input type="search" value={brandQuery} onChange={event => setBrandQuery(event.target.value)} placeholder="Search brands" aria-label="Search brands" className={cx(sField, 'mb-2')} />}
      <div className={cx(manyBrands && 'max-h-[260px] overflow-y-auto')}>
        {brandList.map(([name, total]) => <Box key={name} checked={value.brands.includes(name)} onChange={() => toggleBrand(name)} label={name} count={total} />)}
        {!brandList.length && <p className="py-2 text-[13px] text-[#6b6867]">No brands match.</p>}
      </div>
    </fieldset>}
    {facets.showPrice && <fieldset className={group}><Legend>Price (LKR)</Legend>
      <div className="flex gap-2">
        <PriceField label="Min" value={value.min} placeholder={String(facets.low)} onCommit={min => onChange({ min }, { replace: true })} />
        <PriceField label="Max" value={value.max} placeholder={String(facets.high)} onCommit={max => onChange({ max }, { replace: true })} />
      </div>
      <p className="mt-2 text-[13px] text-[#6b6867]"><bdi>{money.format(facets.low)}</bdi> - <bdi>{money.format(facets.high)}</bdi></p>
    </fieldset>}
    <fieldset className={group}><Legend>Availability</Legend>
      <label className={cx(row, 'justify-between')}>In stock only
        <input type="checkbox" role="switch" checked={value.stock} onChange={event => onChange({ stock: event.target.checked })} className="peer sr-only" />
        <span className={cx('flex h-7 w-12 shrink-0 items-center rounded-full p-[3px] transition-colors motion-reduce:transition-none peer-focus-visible:ring-0 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-gold', value.stock ? 'bg-ink' : 'bg-[#d9d6d4]')}>
          <span className={cx('size-[22px] rounded-full bg-white transition-transform motion-reduce:transition-none', value.stock && 'translate-x-5')} />
        </span>
      </label>
    </fieldset>
  </div>;
}

/** Active filter chips: each one removes a single filter. */
export function ActiveChips({ value, onChange, onClear }) {
  const chips = [];
  if (value.cat) chips.push([`cat`, value.cat, () => onChange({ cat: '', brands: [] })]);
  value.brands.forEach(name => chips.push([`brand-${name}`, name, () => onChange({ brands: value.brands.filter(item => item !== name) })]));
  if (value.min || value.max) chips.push(['price', `${value.min ? money.format(Number(value.min)) : 'Any'} - ${value.max ? money.format(Number(value.max)) : 'Any'}`, () => onChange({ min: '', max: '' })]);
  if (value.stock) chips.push(['stock', 'In stock only', () => onChange({ stock: false })]);
  if (!chips.length) return null;
  return <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
    {chips.map(([key, label, remove]) => <button key={key} type="button" onClick={remove} aria-label={`Remove filter ${label}`} className="relative flex h-9 items-center gap-2 rounded-full border border-transparent bg-gold-soft px-3 text-[13px] text-ink outline-none before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] focus-visible:border-gold"><bdi>{label}</bdi><X size={12} aria-hidden="true" /></button>)}
    <button type="button" onClick={onClear} className="min-h-10 px-2 text-[14px] text-[#44484c] underline">Clear all</button>
  </div>;
}

export function FilterSheet({ open, onClose, applied, products, q, onApply }) {
  const [draft, setDraft] = useState(applied);
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => { if (open) setDraft(applied); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) { setShown(false); return undefined; }
    const frame = requestAnimationFrame(() => { setShown(true); ref.current?.focus(); });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = event => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab' && ref.current) {
        const items = [...ref.current.querySelectorAll('button:not([disabled]),input,[tabindex="0"]')];
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(frame); document.body.style.overflow = overflow; document.removeEventListener('keydown', onKey); };
  }, [open, onClose]);
  const facets = useMemo(() => computeFacets(products, draft, q), [products, draft, q]);
  const total = useMemo(() => filterProducts(products, draft, q).length, [products, draft, q]);
  if (!open) return null;
  return <div className="fixed inset-0 z-50 min-[1100px]:hidden">
    <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="shop-filters-title" tabIndex={-1} className={cx('absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-white outline-none transition-transform duration-200 motion-reduce:transition-none', shown ? 'translate-y-0' : 'translate-y-full')}>
      <div className="flex items-center justify-between px-4 pt-4"><h2 id="shop-filters-title" className={tH2}>Filters</h2><button type="button" onClick={onClose} aria-label="Close filters" className="grid size-10 place-items-center rounded-full hover:bg-soft"><X size={20} /></button></div>
      <div className="px-4 pb-4 pt-2"><FilterPanel value={draft} facets={facets} showClear={false} onChange={patch => setDraft(current => ({ ...current, ...patch }))} onClear={() => setDraft(EMPTY_FILTERS)} /></div>
      <div className="sticky bottom-0 flex gap-3 border-t border-line bg-white p-4">
        <button type="button" className={cx(sBtnLight, 'flex-1')} onClick={() => setDraft(EMPTY_FILTERS)}>Clear</button>
        <button type="button" className={cx(sBtnDark, 'flex-[2]')} onClick={() => onApply(draft)}>Show {total} {total === 1 ? 'product' : 'products'}</button>
      </div>
    </div>
  </div>;
}
