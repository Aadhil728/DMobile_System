import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowsLeftRight, Barcode, CheckCircle, ClockCounterClockwise, CreditCard, MagnifyingGlass, Minus, Money,
  Camera, CaretRight, Package, Pause, Plus, Printer, ShoppingBag, ShoppingCart, Tag, Trash, User, WhatsappLogo, X,
} from '@phosphor-icons/react';
import Thumb, { isAccessory } from './Thumb';
import ReceiptDialog from './ReceiptDialog';
import ScannerDialog from './BarcodeScanner';
import NotificationBell from './NotificationBell';
import { Backdrop, Dialog } from './Modal';
import { Segmented } from './Cards';
import { cx, btnPrimary, btnSecondary, iconBtn, eyebrow, fieldShell } from '../ui';

import { useStockLimit } from '../utils/stockLimit';
import { money } from '../utils/money';
const TAX_RATE = 0;   // no tax charged in this shop
const CATEGORIES = ['All', 'Phones', 'Accessories', 'Low stock'];
const QUICK_CASH = [1000, 2000, 5000, 10000];

/** Choose which physical phone (IMEI) is being sold. */
function UnitPicker({ variant, product, units, onPick, onClose }) {
  const [filter, setFilter] = useState('');
  const shown = units.filter(imei => imei.toLowerCase().includes(filter.trim().toLowerCase()));
  return <Backdrop z="z-[55]" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <Dialog role="dialog" aria-label={`Choose an IMEI for ${product.name}`} className="flex max-h-[calc(100dvh-32px)] w-[min(440px,100%)] flex-col gap-3 overflow-hidden rounded-[14px] p-[18px]">
      <header className="flex items-center gap-3">
        <Thumb size={44} src={variant.imageUrl || product.imageUrl} name={product.name} accessory={false} />
        <div className="min-w-0 flex-1"><h3 className="text-[16px] font-bold">{product.name}</h3><p className="mt-0.5 text-[11px] text-muted">{variant.label ? `${variant.label} · ` : ''}{units.length} in stock - pick the exact phone</p></div>
        <button className={iconBtn} onClick={onClose} aria-label="Close"><X /></button>
      </header>
      <label className={cx(fieldShell, 'h-10')}><MagnifyingGlass size={16} className="shrink-0 text-muted" /><input autoFocus value={filter} onChange={event => setFilter(event.target.value)} placeholder="Type the last digits of the IMEI" aria-label="Filter IMEIs" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#8b8887]" /></label>
      <div className="grid min-h-0 gap-1.5 overflow-y-auto">
        {shown.length === 0 && <p className="py-6 text-center text-[12px] text-muted">No IMEI matches.</p>}
        {shown.map(imei => <button key={imei} onClick={() => onPick(imei)} className="flex items-center justify-between rounded-[10px] border border-line bg-white px-3 py-2.5 text-left tabular-nums transition hover:border-ink active:scale-[.985]">
          <span className="text-[14px]">{imei.slice(0, -4)}<b className="font-bold">{imei.slice(-4)}</b></span><span className="text-[11px] text-muted">{money.format(variant.price)}</span></button>)}
      </div>
    </Dialog>
  </Backdrop>;
}

export default function PosRegister({ products, cart, setCart, held, setHeld, cashier, onCheckout, onNotice, cartOrder, onDetachOrder }) {
  const limit = useStockLimit();
  const searchRef = useRef(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [customer, setCustomer] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [discountType, setDiscountType] = useState('%');
  const [discountValue, setDiscountValue] = useState('');
  const [method, setMethod] = useState('Card');
  const [cashReceived, setCashReceived] = useState('');
  const [splitCash, setSplitCash] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [heldOpen, setHeldOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);   // phones: the order panel slides over the catalogue
  // Paying for a WhatsApp order: its own reserved stock is available to this sale.
  const allow = id => cartOrder?.qty?.[id] || 0;
  useEffect(() => { if (cartOrder) { setCustomer(cartOrder.phone || ''); setCustomerName(cartOrder.customer || ''); } }, [cartOrder?.id]);

  useEffect(() => { searchRef.current?.focus(); }, []);
  useEffect(() => {
    const shortcut = event => { if (event.key === 'F2') { event.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); } };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  const allVariants = useMemo(() => products.flatMap(product => product.variants.map(variant => ({ variant, product }))), [products]);
  const stockOf = id => allVariants.find(entry => entry.variant.id === id)?.variant.stock ?? 0;
  const inCart = id => cart.find(item => item.id === id)?.qty || 0;
  const productInCart = product => product.variants.reduce((sum, variant) => sum + inCart(variant.id), 0);
  const [picker, setPicker] = useState(null);   // product whose variant is being chosen

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return products
      .filter(product => {
        if (category === 'Phones' && isAccessory(product)) return false;
        if (category === 'Accessories' && !isAccessory(product)) return false;
        if (category === 'Low stock' && !(product.stock <= limit || product.variants.some(variant => variant.stock <= limit))) return false;
        return !needle || `${product.name} ${product.detail} ${product.brand} ${product.codes.join(' ')} ${product.variants.map(variant => `${variant.label} ${(variant.imeis || []).join(' ')}`).join(' ')}`.toLowerCase().includes(needle);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, query, category]);

  // ---- IMEI-tracked phones are sold one physical unit at a time ----
  const unitsInCart = useMemo(() => new Set(cart.filter(item => item.imei).map(item => item.imei.toUpperCase())), [cart]);
  const freeUnits = variant => (variant.imeis || []).filter(imei => !unitsInCart.has(imei.toUpperCase()));
  const [unitPicker, setUnitPicker] = useState(null);   // { variant, product }
  const addUnit = (variant, product, imei) => {
    setCart(items => [...items, { key: `${variant.id}:${imei}`, id: variant.id, imei, productId: product.id, name: product.name, label: variant.label, code: variant.code, price: variant.price, imageUrl: variant.imageUrl || product.imageUrl, accessory: isAccessory(product), qty: 1, tracked: true }]);
  };
  const findUnit = raw => {
    const code = String(raw).trim().toUpperCase();
    for (const entry of allVariants) if ((entry.variant.imeis || []).some(imei => imei.toUpperCase() === code)) return { ...entry, imei: (entry.variant.imeis || []).find(imei => imei.toUpperCase() === code) };
    return null;
  };

  const add = (variant, product) => {
    const label = `${product.name}${variant.label ? ` (${variant.label})` : ''}`;
    if (product.imeiTracked) {
      const free = freeUnits(variant);
      if (!free.length || inCart(variant.id) >= variant.stock + allow(variant.id)) { onNotice(variant.stock + allow(variant.id) > 0 ? `No more ${label} available - the rest are in this sale or reserved for WhatsApp orders` : `${label} is out of stock`); return false; }
      if (free.length === 1) addUnit(variant, product, free[0]); else setUnitPicker({ variant, product });
      return true;
    }
    if (variant.stock + allow(variant.id) <= 0) { onNotice(`${label} is out of stock`); return false; }
    if (inCart(variant.id) >= variant.stock + allow(variant.id)) { onNotice(`Only ${variant.stock + allow(variant.id)} of ${label} available`); return false; }
    setCart(items => items.some(item => item.id === variant.id)
      ? items.map(item => item.id === variant.id ? { ...item, qty: item.qty + 1 } : item)
      : [...items, { key: variant.id, id: variant.id, productId: product.id, name: product.name, label: variant.label, code: variant.code, price: variant.price, imageUrl: variant.imageUrl || product.imageUrl, accessory: isAccessory(product), qty: 1 }]);
    return true;
  };

  const [scanning, setScanning] = useState(false);
  // Camera scan: add the exact colour/storage whose barcode or IMEI matches.
  const scanCode = raw => {
    const code = String(raw).trim().toLowerCase();
    const unit = findUnit(raw);
    if (unit) {
      const unitName = `${unit.product.name}${unit.variant.label ? ` · ${unit.variant.label}` : ''}`;
      if (unitsInCart.has(unit.imei.toUpperCase())) return { ok: false, message: `${unitName} (${unit.imei}) is already in this sale` };
      addUnit(unit.variant, unit.product, unit.imei);
      return { ok: true, message: `${unitName} · ${unit.imei} added` };
    }
    const match = allVariants.find(entry => entry.variant.code.toLowerCase() === code);
    if (!match) return { ok: false, message: `No product with code ${raw}` };
    const name = `${match.product.name}${match.variant.label ? ` · ${match.variant.label}` : ''}`;
    if (match.product.imeiTracked) return { ok: false, message: `${name}: scan the IMEI of the exact phone being sold` };
    if (match.variant.stock + allow(match.variant.id) <= 0) return { ok: false, message: `${name} is out of stock` };
    if (inCart(match.variant.id) >= match.variant.stock + allow(match.variant.id)) return { ok: false, message: `Only ${match.variant.stock + allow(match.variant.id)} of ${name} available` };
    add(match.variant, match.product);
    return { ok: true, message: `${name} added` };
  };

  const chooseProduct = product => {
    if (product.variants.length === 1) add(product.variants[0], product);
    else setPicker(product);
  };

  const changeQty = (item, delta) => {
    if (delta > 0 && item.qty >= stockOf(item.id) + allow(item.id)) { onNotice(`Only ${stockOf(item.id) + allow(item.id)} of ${item.name}${item.label ? ` (${item.label})` : ''} in stock`); return; }
    setCart(items => items.map(entry => entry.key === item.key ? { ...entry, qty: entry.qty + delta } : entry).filter(entry => entry.qty > 0));
  };
  const removeLine = item => setCart(items => items.filter(entry => entry.key !== item.key));

  const submitSearch = event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const needle = query.trim().toLowerCase();
    if (!needle) return;
    const unit = findUnit(needle);
    if (unit) {
      if (unitsInCart.has(unit.imei.toUpperCase())) { onNotice(`${unit.imei} is already in this sale`); return; }
      addUnit(unit.variant, unit.product, unit.imei); setQuery(''); onNotice(`${unit.product.name}${unit.variant.label ? ` · ${unit.variant.label}` : ''} · ${unit.imei} added`); return;
    }
    const exact = allVariants.find(entry => entry.variant.code.toLowerCase() === needle);
    if (exact) { if (add(exact.variant, exact.product)) { setQuery(''); onNotice(`${exact.product.name}${exact.variant.label ? ` · ${exact.variant.label}` : ''} added`); } return; }
    if (visible.length === 1) { chooseProduct(visible[0]); setQuery(''); return; }
    onNotice('No exact barcode or IMEI match found');
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const units = cart.reduce((sum, item) => sum + item.qty, 0);
  const rawDiscount = Number(discountValue) || 0;
  const discount = Math.min(subtotal, discountType === '%' ? subtotal * Math.min(rawDiscount, 100) / 100 : rawDiscount);
  const tax = (subtotal - discount) * TAX_RATE;
  const total = subtotal - discount + tax;
  const cashValue = Number(cashReceived) || 0;
  const splitValue = Math.min(Number(splitCash) || 0, total);
  const paymentValid = cart.length > 0 && (method === 'Card' || (method === 'Cash' && cashValue >= total) || (method === 'Split' && splitValue > 0 && splitValue < total));

  const resetTicket = () => {
    setCustomer(''); setCustomerName(''); setDiscountValue(''); setCashReceived(''); setSplitCash(''); setMethod('Card');
    window.requestAnimationFrame(() => searchRef.current?.focus());
  };

  const clear = () => {
    if (!cart.length) return;
    if (!window.confirm('Clear all items from this sale?')) return;
    setCart([]); resetTicket();
  };

  const hold = () => {
    if (!cart.length) return;
    setHeld(list => [{ id: Date.now(), items: cart, customer, customerName, time: new Date() }, ...list]);
    setCart([]); resetTicket();
    onNotice('Sale put on hold');
  };

  const resume = entry => {
    if (cart.length) { onNotice('Finish or hold the current sale before resuming another'); return; }
    setCart(entry.items); setCustomer(entry.customer || ''); setCustomerName(entry.customerName || '');
    setHeld(list => list.filter(item => item.id !== entry.id));
    setHeldOpen(false);
  };

  const charge = async () => {
    if (!paymentValid || busy) return;
    setBusy(true);
    try {
      const cashPaid = method === 'Cash' ? cashValue : method === 'Split' ? splitValue : 0;
      // The server recalculates prices, tax and stock; the client only sends what was chosen.
      const saved = await onCheckout({
        items: cart.map(({ id, qty, imei }) => ({ id, qty, ...(imei ? { imei } : {}) })), customerPhone: customer.trim(), customerName: customerName.trim(),
        discount: Math.round(discount * 100) / 100, method, cash: cashPaid,
      });
      setReceipt({
        ...saved, cashier, items: cart.map(line => ({ ...line, variantId: line.id })), customer: customer.trim(),
        customerName: saved.customerName || customerName.trim(), time: saved.time,
        change: method === 'Cash' ? Math.max(0, cashValue - saved.total) : 0,
      });
      resetTicket(); setOrderOpen(false);
    } catch (error) {
      onNotice(error.message);
    } finally { setBusy(false); }
  };

  const EmptyState = ({ icon, title, text }) => <div className="grid place-items-center gap-1.5 px-4 py-10 text-center text-muted [&_svg]:text-[#a9a5a3]">{icon}<b className="text-[13px] text-ink">{title}</b><span className="text-[12px]">{text}</span></div>;
  const stockTone = { ok: 'bg-[#d8f7de] text-[#0b6b2e]', low: 'bg-[#ffdcc3] text-[#7a3a00]', out: 'bg-[#ffd9d4] text-[#8a1111]' };
  const payInput = 'h-[38px] w-full rounded-lg border border-line bg-white px-2.5 text-[15px] font-medium tabular-nums outline-none transition focus:border-gold';

  return <div className="grid h-dvh min-w-0 flex-1 grid-cols-[minmax(0,1fr)_410px] font-ios-body max-[1100px]:grid-cols-[minmax(0,1fr)_360px] max-[860px]:flex max-[860px]:h-auto max-[860px]:flex-col max-[860px]:pb-[150px]">
    <section className="flex min-w-0 flex-col gap-3.5 overflow-y-auto px-6 pb-6 pt-[22px] max-[860px]:overflow-visible max-[860px]:px-3.5 max-[860px]:py-4">
      <header className="flex items-end justify-between gap-4">
        <div><p className={eyebrow}>Point of sale</p><h1 className="mt-1 whitespace-nowrap font-ios-head text-[23px] font-bold tracking-[-.02em] max-[860px]:text-[20px]">POS register</h1></div>
        <div className="relative flex items-center gap-2 max-[860px]:gap-1.5">
          <button onClick={() => setOrderOpen(true)} aria-label="Open current order" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3 text-[12px] font-medium text-white shadow-sm transition active:scale-95 min-[861px]:hidden">
            <ShoppingBag size={16} /> Order <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white/20 px-1 text-[11px] tabular-nums">{units}</span>
          </button>
          <button className={cx(btnSecondary, '!px-3 !py-2 !text-[11px] max-[860px]:!h-9 max-[860px]:!rounded-full max-[860px]:!px-3')} onClick={() => setHeldOpen(open => !open)} disabled={!held.length && !heldOpen} aria-label="Held sales">
            <ClockCounterClockwise size={16} /> <span className="max-[860px]:hidden">Held sales</span> <span className="rounded-full bg-soft px-2 py-0.5 text-[10px] tabular-nums">{held.length}</span>
          </button>
          {heldOpen && <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-[280px] origin-top-right animate-pop rounded-[10px] border border-[#cbc7c5] bg-white p-1.5 shadow-pop">
            {held.length === 0 ? <p className="p-2.5 text-[11px] text-muted">No held sales</p> : held.map(entry => <button key={entry.id} onClick={() => resume(entry)} className="flex w-full items-center justify-between gap-2.5 rounded-[7px] p-2 text-left transition hover:bg-soft">
              <span className="flex flex-col"><b className="text-[11px]">{entry.items.reduce((sum, item) => sum + item.qty, 0)} items · {money.format(entry.items.reduce((sum, item) => sum + item.price * item.qty, 0))}</b><small className="text-[10px] text-muted">{entry.customerName || entry.customer || 'Walk-in'} · {entry.time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small></span>
              <i className="text-[10px] font-bold not-italic text-gold-dark">Resume</i>
            </button>)}
          </div>}
          <NotificationBell />
        </div>
      </header>

      <div className={cx(fieldShell, 'h-12 gap-2.5 rounded-xl border-[1.5px] !bg-white px-3.5')}>
        <MagnifyingGlass size={20} className="shrink-0 text-muted" />
        <input ref={searchRef} value={query} onChange={event => setQuery(event.target.value)} onKeyDown={submitSearch} placeholder="Scan or search products" aria-label="Search or scan product" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[#8b8887]" />
        <button type="button" onClick={() => setScanning(true)} aria-label="Scan with camera" title="Scan with camera" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[12px] transition hover:bg-soft active:scale-95"><Camera size={16} /> Scan</button>
        {query
          ? <button onClick={() => { setQuery(''); searchRef.current?.focus(); }} aria-label="Clear search" className="grid size-[26px] place-items-center rounded-md bg-soft transition hover:bg-line/60"><X size={14} /></button>
          : <kbd className="rounded-[5px] border border-line bg-soft px-1.5 py-[3px] text-[10px] text-muted max-[860px]:hidden">F2</kbd>}
      </div>

      <div className="flex flex-wrap gap-2 max-[860px]:-mx-3.5 max-[860px]:flex-nowrap max-[860px]:overflow-x-auto max-[860px]:px-3.5 max-[860px]:pb-0.5 [&>button]:shrink-0" role="tablist" aria-label="Product categories">
        {CATEGORIES.map(name => <button key={name} role="tab" aria-selected={category === name} onClick={() => setCategory(name)}
          className={cx('rounded-full border px-4 py-[7px] text-[12px] font-normal transition active:scale-95', category === name ? 'border-ink bg-ink text-white' : 'border-line bg-white text-[#444] hover:bg-soft')}>{name}</button>)}
      </div>

      {visible.length === 0
        ? <EmptyState icon={<Package size={30} />} title="No matching products" text="Try another name, barcode or IMEI." />
        : <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] content-start gap-3.5 max-[520px]:grid-cols-2 max-[520px]:gap-2.5">
          {visible.map(product => {
            const qty = productInCart(product);
            const out = product.stock <= 0;
            const multi = product.variants.length > 1;
            const low = product.stock <= limit || product.variants.some(variant => variant.stock > 0 && variant.stock <= limit);
            return <button key={product.id} disabled={out} onClick={() => chooseProduct(product)} aria-label={`${multi ? 'Choose a variant of' : 'Add'} ${product.name}, ${money.format(product.price)}`}
              className={cx('relative flex flex-col items-stretch gap-[3px] rounded-[14px] border-[1.5px] p-2.5 pb-3 text-left transition duration-200 enabled:hover:-translate-y-0.5 enabled:hover:border-ink enabled:hover:shadow-[0_8px_22px_rgba(31,27,24,.1)] enabled:active:scale-[.975] max-[520px]:p-2 max-[520px]:pb-2.5',
                qty ? 'border-gold bg-[#fffbf0]' : 'border-line bg-white', out && 'cursor-not-allowed opacity-55')}>
              <span className="relative mb-2 block max-[520px]:mb-0.5">
                <Thumb size="fill" src={product.imageUrl} name={product.name} accessory={isAccessory(product)} className="max-[520px]:!aspect-[16/11] max-[520px]:[&_img]:!object-cover max-[520px]:[&_img]:!p-0" />
                <em className={cx('absolute left-2 top-2 whitespace-nowrap rounded-full px-2 py-[5px] text-[10px] font-bold not-italic leading-none', stockTone[out ? 'out' : low ? 'low' : 'ok'])}>{out ? 'Out of stock' : `${product.stock} left`}</em>
                {qty > 0 && <span className="absolute right-2 top-2 grid h-6 min-w-6 place-items-center rounded-full bg-ink px-[7px] text-[11px] font-bold text-white shadow-[0_2px_6px_rgba(0,0,0,.25)]">{qty}</span>}
              </span>
              <b className="line-clamp-2 px-0.5 text-[13px] leading-[18px]">{product.name}</b>
              <small className="line-clamp-1 px-0.5 text-[11px] leading-4 text-muted">{multi ? product.detail : [product.variants[0]?.label, product.detail].filter(Boolean).join(' · ')}</small>
              <span className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
                <strong className="inline-flex items-baseline gap-[5px] whitespace-nowrap font-ios-head text-[13px] font-semibold tabular-nums">{product.priceMax > product.price && <i className="text-[10px] font-medium not-italic text-muted">From</i>}{money.format(product.price)}</strong>
                <span className="ml-auto flex items-center gap-1.5">{multi && <em className="whitespace-nowrap rounded-full bg-[#fff0c8] px-2 py-[3px] text-[10px] font-normal not-italic text-gold-dark">{product.variants.length} options</em>}<span className="grid size-7 place-items-center rounded-full bg-soft text-ink"><Plus weight="bold" size={14} /></span></span>
              </span>
            </button>;
          })}
        </div>}
    </section>

    <>
    {orderOpen && <div onClick={() => setOrderOpen(false)} className="fixed inset-0 z-[45] animate-scrim bg-ink/40 backdrop-blur-sm min-[861px]:hidden" />}
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] z-20 px-4 pb-2 min-[861px]:hidden">
      <button onClick={() => setOrderOpen(true)} className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-white/95 px-3 py-2.5 text-left shadow-[0_6px_20px_rgba(17,19,21,.12)] backdrop-blur-md transition active:scale-[.98]">
        <span className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink text-white"><ShoppingBag size={18} /></span>
          <span className="flex flex-col"><b className="text-[13px] tabular-nums">Current order · {units} {units === 1 ? 'item' : 'items'}</b><small className="text-[12px] tabular-nums text-muted">{money.format(total)}</small></span></span>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[12px] font-medium">Open panel <CaretRight size={14} /></span>
      </button>
    </div>
    <aside aria-label="Current sale" className={cx('flex h-dvh min-h-0 flex-col border-l border-line bg-white max-[860px]:fixed max-[860px]:inset-y-0 max-[860px]:right-0 max-[860px]:z-50 max-[860px]:w-[min(360px,92vw)] max-[860px]:shadow-[-12px_0_40px_rgba(17,19,21,.18)] max-[860px]:transition-[transform,visibility] max-[860px]:duration-[250ms]',
      !orderOpen && 'max-[860px]:invisible max-[860px]:translate-x-full')}>
      <header className="flex items-center justify-between px-5 pb-3 pt-[18px]">
        <div><p className={eyebrow}>New order</p><h2 className="mt-[3px] text-[17px] font-bold">Current sale</h2></div>
        <span className="flex items-center gap-1">
          <button onClick={clear} disabled={!cart.length} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-normal text-danger transition enabled:hover:bg-[#ffdad5] disabled:cursor-not-allowed disabled:opacity-35"><Trash size={15} /> Clear</button>
          <button onClick={() => setOrderOpen(false)} aria-label="Close order panel" className="grid size-8 place-items-center rounded-full border border-line bg-white transition hover:bg-soft min-[861px]:hidden"><X size={16} /></button>
        </span>
      </header>

      {cartOrder && <div className="mx-5 mb-2.5 flex items-center gap-2 rounded-lg border border-[#c5d8ff] bg-[#eef4ff] px-3 py-2 text-[12px] text-[#0b3a7a]">
        <WhatsappLogo size={16} weight="fill" className="shrink-0" /><span className="min-w-0 flex-1 truncate">Paying for WhatsApp order <b className="font-semibold">#WA-{cartOrder.number}</b> · {cartOrder.customer}</span>
        <button onClick={onDetachOrder} className="shrink-0 rounded-md px-1.5 py-1 text-[11px] underline-offset-2 hover:underline">Detach</button></div>}
      <div className="mx-5 mb-2.5 grid grid-cols-2 gap-2">
        <label className={cx(fieldShell, 'h-[38px] min-w-0')}>
          <User size={15} className="shrink-0 text-muted" />
          <input value={customerName} onChange={event => setCustomerName(event.target.value)} placeholder="Name" aria-label="Customer name (optional)" autoComplete="off" className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-[#8b8887]" />
        </label>
        <label className={cx(fieldShell, 'h-[38px] min-w-0')}>
          <WhatsappLogo size={15} className="shrink-0 text-[#1f9d55]" />
          <input type="tel" value={customer} onChange={event => setCustomer(event.target.value)} placeholder="Phone" aria-label="Customer phone (optional)" className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-[#8b8887]" />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto border-y border-line">
        {cart.length === 0
          ? <EmptyState icon={<ShoppingCart size={30} />} title="Sale is empty" text="Scan a barcode or tap a product to begin." />
          : cart.map(item => <article key={item.key || item.id} className="group relative grid grid-cols-[36px_minmax(0,1fr)_auto_auto] items-center gap-x-2.5 border-b border-[#efecec] px-5 py-2.5">
            <Thumb src={item.imageUrl} name={item.name} accessory={item.accessory} />
            <span className="flex min-w-0 flex-col"><b className="truncate text-[12px]">{item.name}</b><small className="truncate text-[11px] text-muted">{item.label ? `${item.label} · ` : ''}{money.format(item.price)} each</small>{item.imei && <small className="truncate text-[11px] tabular-nums text-ink">IMEI {item.imei}</small>}</span>
            {item.tracked ? <span className="rounded-md bg-soft px-2 py-1 text-[11px] text-muted">1 unit</span> : <div className="flex items-center overflow-hidden rounded-lg border border-line">
              <button onClick={() => changeQty(item, -1)} aria-label={`Decrease ${item.name}`} className="grid h-[30px] w-7 place-items-center bg-soft transition hover:bg-[#ebe7e5] active:scale-90"><Minus weight="bold" size={12} /></button>
              <span className="min-w-7 text-center text-[12px] font-normal tabular-nums">{item.qty}</span>
              <button onClick={() => changeQty(item, 1)} aria-label={`Increase ${item.name}`} className="grid h-[30px] w-7 place-items-center bg-soft transition hover:bg-[#ebe7e5] active:scale-90"><Plus weight="bold" size={12} /></button>
            </div>}
            <strong className="min-w-[70px] text-right text-[12px] font-normal tabular-nums">{money.format(item.price * item.qty)}</strong>
            <button onClick={() => removeLine(item)} aria-label={`Remove ${item.name}`} className="absolute right-1.5 top-1.5 hidden size-5 place-items-center rounded-[5px] text-[#9a9795] hover:bg-[#ffdad5] hover:text-danger focus-visible:grid group-hover:grid"><X size={12} /></button>
          </article>)}
      </div>

      <footer className="flex flex-col gap-3 bg-white px-5 pb-[calc(18px+env(safe-area-inset-bottom))] pt-3.5">
        <div className="flex items-center gap-2 text-[12px] text-[#444]">
          <Tag size={17} />
          <span className="flex-1 font-medium">Discount</span>
          <input type="number" min="0" step="0.01" value={discountValue} onChange={event => setDiscountValue(event.target.value)} placeholder="0" aria-label="Discount amount" className="h-8 w-20 rounded-lg border border-line bg-white px-[9px] text-right text-[12px] outline-none transition focus:border-gold focus:bg-white" />
          <Segmented label="Discount type" value={discountType} onChange={setDiscountType} options={[{ value: '%', label: '%' }, { value: 'Rs', label: 'Rs' }]} />
        </div>

        <div className="flex flex-col gap-1.5 text-[12px] text-[#555]">
          <span className="flex justify-between">Subtotal ({units} {units === 1 ? 'item' : 'items'})<b className="font-medium tabular-nums text-ink">{money.format(subtotal)}</b></span>
          {discount > 0 && <span className="flex justify-between">Discount<b className="font-medium tabular-nums text-ok">−{money.format(discount)}</b></span>}
          {TAX_RATE > 0 && <span className="flex justify-between">Tax ({TAX_RATE * 100}%)<b className="font-medium tabular-nums text-ink">{money.format(tax)}</b></span>}
          <span className="mt-1 flex items-center justify-between border-t border-dashed border-[#bdb9b7] pt-2.5 text-[15px] font-bold text-ink">Total due<b className="text-[21px] tabular-nums">{money.format(total)}</b></span>
        </div>

        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Payment method">
          {[['Card', <CreditCard size={18} />], ['Cash', <Money size={18} />], ['Split', <ArrowsLeftRight size={18} />]].map(([name, icon]) => <button key={name} aria-pressed={method === name} onClick={() => setMethod(name)}
            className={cx('inline-flex h-[42px] items-center justify-center gap-[7px] rounded-[9px] border-[1.5px] text-[12px] font-normal transition active:scale-[.97]', method === name ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:bg-soft')}>{icon}{name}</button>)}
        </div>

        {method === 'Cash' && <div className="flex flex-col gap-2 rounded-[10px] border border-line bg-soft p-2.5">
          <label className="flex flex-col gap-1 text-[11px] font-medium">Cash received (LKR)<input type="number" min="0" step="0.01" value={cashReceived} onChange={event => setCashReceived(event.target.value)} placeholder={total.toFixed(2)} className={payInput} /></label>
          <div className="grid grid-cols-5 gap-1.5">
            <button onClick={() => setCashReceived(total.toFixed(2))} disabled={!cart.length} className="h-8 rounded-[7px] border border-line bg-white text-[11px] font-normal transition enabled:hover:bg-[#f5f1ee] disabled:opacity-45">Exact</button>
            {QUICK_CASH.map(amount => <button key={amount} onClick={() => setCashReceived(String(amount))} className="h-8 rounded-[7px] border border-line bg-white text-[11px] font-normal tabular-nums transition hover:bg-[#f5f1ee]">{amount.toLocaleString('en-US')}</button>)}
          </div>
          <span className="flex items-center justify-between text-[12px] text-[#555]">Change due <b className="text-[15px] font-bold tabular-nums text-ink">{money.format(Math.max(0, cashValue - total))}</b></span>
        </div>}
        {method === 'Split' && <div className="flex flex-col gap-2 rounded-[10px] border border-line bg-soft p-2.5">
          <label className="flex flex-col gap-1 text-[11px] font-medium">Cash amount<input type="number" min="0" max={total} step="0.01" value={splitCash} onChange={event => setSplitCash(event.target.value)} placeholder="0.00" className={payInput} /></label>
          <span className="flex items-center justify-between text-[12px] text-[#555]">Charge to card <b className="text-[15px] font-bold tabular-nums text-ink">{money.format(Math.max(0, total - splitValue))}</b></span>
        </div>}

        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button className={cx(btnSecondary, 'h-[52px]')} onClick={hold} disabled={!cart.length}><Pause weight="bold" /> Hold</button>
          <button className={cx(btnPrimary, 'h-[52px] !text-[14px]')} onClick={charge} disabled={!paymentValid || busy}><CheckCircle weight="bold" size={18} /> {busy ? 'Processing…' : `Charge ${money.format(total)}`}</button>
        </div>
      </footer>
    </aside></>

    {scanning && <ScannerDialog continuous title="Scan products" hint="Scan each item - it is added to the sale" onScan={scanCode} onClose={() => { setScanning(false); window.requestAnimationFrame(() => searchRef.current?.focus()); }} />}
    {picker && <Backdrop onMouseDown={event => event.target === event.currentTarget && setPicker(null)}>
      <Dialog role="dialog" aria-label={`Choose a variant of ${picker.name}`} className="flex max-h-[calc(100dvh-32px)] w-[min(520px,100%)] flex-col gap-3.5 overflow-auto rounded-[14px] p-[18px]">
        <header className="flex items-center gap-3">
          <Thumb size={44} src={picker.imageUrl} name={picker.name} accessory={isAccessory(picker)} />
          <div className="min-w-0 flex-1"><h3 className="text-[16px] font-bold">{picker.name}</h3><p className="mt-0.5 text-[11px] text-muted">{picker.optionNames.join(' · ') || 'Choose an option'}</p></div>
          <button className={iconBtn} onClick={() => setPicker(null)} aria-label="Close"><X /></button>
        </header>
        <div className="grid gap-2">
          {picker.variants.map(variant => {
            const out = variant.stock <= 0;
            const qty = inCart(variant.id);
            return <button key={variant.id} disabled={out} onClick={() => { if (add(variant, picker)) setPicker(null); }}
              className={cx('grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-[11px] border-[1.5px] px-3 py-2.5 text-left transition active:scale-[.985] enabled:hover:border-ink enabled:hover:shadow-[0_4px_14px_rgba(31,27,24,.1)]', qty ? 'border-gold bg-[#fffbf0]' : 'border-line bg-white', out && 'cursor-not-allowed opacity-50')}>
              <Thumb size={40} src={variant.imageUrl || picker.imageUrl} name={variant.label} accessory={isAccessory(picker)} />
              <span className="flex min-w-0 flex-col"><b className="text-[13px]">{variant.label || picker.name}</b><small className={cx('text-[11px] font-normal', variant.stock <= limit ? 'text-[#9b3a12]' : 'text-[#0b6b2e]')}>{out ? 'Sold out' : `${variant.stock} left`}{qty ? ` · ${qty} in sale` : ''}</small></span>
              <strong className="whitespace-nowrap text-[13px] font-normal tabular-nums">{money.format(variant.price)}</strong>
            </button>;
          })}
        </div>
      </Dialog>
    </Backdrop>}

    {unitPicker && <UnitPicker variant={unitPicker.variant} product={unitPicker.product} units={freeUnits(unitPicker.variant)} onPick={imei => { addUnit(unitPicker.variant, unitPicker.product, imei); setUnitPicker(null); }} onClose={() => setUnitPicker(null)} />}

    {receipt && <ReceiptDialog sale={receipt} heading="Payment received" subheading={`Order #DM-${receipt.id} completed`} onClose={() => setReceipt(null)} primary={{ label: 'New sale', icon: <Barcode weight="bold" />, onClick: () => setReceipt(null) }} />}
  </div>;
}
