import React, { useEffect, useMemo, useState } from 'react';
import { CaretRight, Check, Minus, Plus, ShoppingBag, WhatsappLogo } from '@phosphor-icons/react';
import { href, useStore } from './StoreContext';
import { Notice, ProductImage, sBtnDark, sBtnLight, shell } from './parts';
import { useTitle } from './pages';
import { cx } from '../ui';
import { money } from '../utils/money';
import { waLink } from '../utils/whatsapp';

export default function ProductPage({ id }) {
  const { products, loading, shop, add, cart } = useStore();
  const product = products.find(item => item.id === id);
  useTitle(product ? `${product.name} - ${shop.name}` : shop.name);

  const names = product?.optionNames?.filter(name => product.variants.some(variant => variant.options?.[name])) || [];
  const first = product?.variants.find(variant => !variant.soldOut) || product?.variants[0];
  const [picked, setPicked] = useState({});
  const [qty, setQty] = useState(1);
  const [photo, setPhoto] = useState('');
  const [added, setAdded] = useState(false);
  useEffect(() => { if (first) { setPicked(names.length ? Object.fromEntries(names.map(name => [name, first.options?.[name] || ''])) : { id: first.id }); setQty(1); setPhoto(''); } }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const variant = useMemo(() => {
    if (!product) return null;
    if (!names.length) return product.variants.find(item => item.id === picked.id) || first;
    return product.variants.find(item => names.every(name => (item.options?.[name] || '') === picked[name])) || null;
  }, [product, picked]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading && !product) return <div className={cx(shell, 'pt-8')}><div className="grid gap-8 min-[860px]:grid-cols-2"><div className="aspect-square animate-pulse rounded-3xl bg-soft" /><div className="flex flex-col gap-3"><div className="h-8 w-2/3 animate-pulse rounded bg-soft" /><div className="h-6 w-1/3 animate-pulse rounded bg-soft" /></div></div></div>;
  if (!product) return <div className={cx(shell, 'pt-10')}><Notice title="We could not find that product" text="It may have sold out or been removed."><a href={href('shop')} className={sBtnDark}>Back to the shop</a></Notice></div>;

  // A value is struck through only when every variant with it is sold out; picking it jumps to one that is in stock.
  const reachable = (name, value) => product.variants.some(item => (item.options?.[name] || '') === value && !item.soldOut);
  const values = name => [...new Set(product.variants.map(item => item.options?.[name]).filter(Boolean))];
  const choose = (name, value) => {
    const next = { ...picked, [name]: value };
    // if the new combination does not exist, jump to the closest in-stock variant that has this value
    if (!product.variants.some(item => names.every(key => (item.options?.[key] || '') === next[key]))) {
      const near = product.variants.find(item => (item.options?.[name] || '') === value && !item.soldOut) || product.variants.find(item => (item.options?.[name] || '') === value);
      if (near) names.forEach(key => { next[key] = near.options?.[key] || ''; });
    }
    setPicked(next); setQty(1); setPhoto('');
  };

  const gallery = [...new Set([product.imageUrl, ...product.variants.map(item => item.imageUrl)].filter(Boolean))];
  const shownImage = photo || variant?.imageUrl || product.imageUrl || gallery[0] || '';
  const inBasket = variant ? cart.find(item => item.variantId === variant.id)?.qty || 0 : 0;
  const room = variant ? Math.max(0, variant.max - inBasket) : 0;
  const label = variant?.label || '';
  const addToBasket = () => { if (!variant || variant.soldOut || room < 1) return; add(variant.id, Math.min(qty, room)); setAdded(true); setTimeout(() => setAdded(false), 1800); };
  const ask = `Hi, I'm interested in ${product.name}${label ? ` (${label})` : ''}${variant ? ` - ${money.format(variant.price)}` : ''}. Is it available?`;

  return <div className={cx(shell, 'flex flex-col gap-5 pt-5 min-[720px]:pt-8')}>
    <nav className="flex flex-wrap items-center gap-1 text-[13px] text-muted"><a className="hover:text-ink hover:underline" href={href('shop')}>Shop</a><CaretRight size={11} /><a className="hover:text-ink hover:underline" href={href('shop', { cat: product.category })}>{product.category}</a><CaretRight size={11} /><span className="truncate text-ink">{product.name}</span></nav>
    <div className="grid gap-6 [&>*]:min-w-0 min-[860px]:grid-cols-2 min-[860px]:gap-12">
      <div className="flex flex-col gap-3 min-[860px]:sticky min-[860px]:top-[92px] min-[860px]:self-start">
        <ProductImage src={shownImage} name={product.name} className="aspect-square rounded-3xl border border-line" />
        {gallery.length > 1 && <div className="flex gap-2 overflow-x-auto pb-1">{gallery.map(src => <button key={src} onClick={() => setPhoto(src)} className={cx('size-[68px] shrink-0 overflow-hidden rounded-xl border-2 transition', src === shownImage ? 'border-ink' : 'border-transparent opacity-70 hover:opacity-100')}><img src={src} alt="" className="size-full object-cover" /></button>)}</div>}
      </div>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          {product.brand && <span className="text-[14px] text-muted">{product.brand}</span>}
          <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-.025em] min-[720px]:text-[38px]">{product.name}</h1>
          <div className="mt-1 flex items-baseline gap-3"><b className="text-[26px] font-bold tabular-nums">{variant ? money.format(variant.price) : 'Not available'}</b>
            {variant && (variant.soldOut ? <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-medium uppercase tracking-[.05em] text-white">Sold out</span> : variant.max <= 3 ? <span className="rounded-full bg-[#ffdcc3]/60 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[.05em] text-[#633000]">Only {variant.max} left</span> : <span className="rounded-full bg-[#c5ffc8]/50 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[.05em] text-[#004418]">In stock</span>)}</div>
        </div>

        {names.length ? names.map(name => <div key={name} className="flex flex-col gap-2"><b className="text-[14px] font-medium">{name}<span className="ml-2 font-normal text-muted">{picked[name]}</span></b>
          <div className="flex flex-wrap gap-2">{values(name).map(value => { const active = picked[name] === value; const ok = reachable(name, value); 
            return <button key={value} onClick={() => choose(name, value)} className={cx('min-h-[44px] rounded-xl border px-4 text-[14px] transition active:scale-95', active ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-[#8b8887]', !ok && !active && 'text-[#9a9694] line-through decoration-[#c9c5c3]')}>{value}</button>; })}</div></div>)
          : product.variants.length > 1 && <div className="flex flex-col gap-2"><b className="text-[14px] font-medium">Choose an option</b><div className="flex flex-wrap gap-2">{product.variants.map(item => <button key={item.id} onClick={() => { setPicked({ id: item.id }); setQty(1); setPhoto(''); }} className={cx('min-h-[44px] rounded-xl border px-4 text-[14px] transition active:scale-95', picked.id === item.id ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-[#8b8887]', item.soldOut && picked.id !== item.id && 'text-[#9a9694] line-through')}>{item.label || 'Standard'}</button>)}</div></div>}

        {variant && !variant.soldOut && <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-[50px] items-center rounded-full border border-line"><button className="grid size-[50px] place-items-center rounded-full transition hover:bg-soft active:scale-90 disabled:opacity-30" disabled={qty <= 1} onClick={() => setQty(qty - 1)} aria-label="Less"><Minus size={16} /></button><span className="w-8 text-center text-[16px] tabular-nums">{qty}</span><button className="grid size-[50px] place-items-center rounded-full transition hover:bg-soft active:scale-90 disabled:opacity-30" disabled={qty >= room} onClick={() => setQty(qty + 1)} aria-label="More"><Plus size={16} /></button></div>
          <button onClick={addToBasket} disabled={room < 1} className={cx(sBtnDark, 'min-h-[50px] min-w-[180px] flex-1')}>{added ? <><Check size={18} weight="bold" /> Added to basket</> : room < 1 ? 'Maximum in basket' : <><ShoppingBag size={18} /> Add to basket</>}</button>
        </div>}
        {inBasket > 0 && <a href={href('cart')} className="text-[14px] text-gold-dark hover:underline">{inBasket} in your basket - view basket</a>}
        {shop.whatsapp && <a href={waLink(shop.whatsapp, ask)} target="_blank" rel="noreferrer" className={cx(sBtnLight, 'min-h-[50px]')}><WhatsappLogo size={19} className="text-[#1f9d55]" /> Ask about this on WhatsApp</a>}

        {product.detail && <div className="flex flex-col gap-1.5 border-t border-line pt-5"><b className="text-[14px] font-medium">About this product</b><p className="text-[15px] leading-7 text-[#44484c]">{product.detail}</p></div>}
        <ul className="flex flex-col gap-2 border-t border-line pt-5 text-[14px] text-[#44484c]"><li className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-[#1f9d55]" /> We confirm your order on WhatsApp</li><li className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-[#1f9d55]" /> Pay on delivery or when you collect from the shop</li></ul>
      </div>
    </div>
  </div>;
}
