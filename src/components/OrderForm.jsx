import React, { useMemo, useState } from 'react';
import { CheckCircle, Minus, Plus, Warning, X } from '@phosphor-icons/react';
import { Backdrop, Dialog } from './Modal';
import { Segmented } from './Cards';
import SearchableSelect from './SearchableSelect';
import Thumb, { isAccessory } from './Thumb';
import { api } from '../api';
import { money } from '../utils/money';
import { btnPrimary, btnSecondary, cx, eyebrow, field, fieldLabel, iconBtn, muted } from '../ui';

/** Log a WhatsApp order by hand, or edit an open one. `order` is set when editing. */
export default function OrderForm({ order, products, onClose, onSaved }) {
  const editing = Boolean(order);
  const [data, setData] = useState(() => order
    ? { customer: order.customer, phone: order.phone, fulfilment: order.fulfilment, address: order.address, deliveryFee: order.deliveryFee || '', notes: order.notes }
    : { customer: '', phone: '', fulfilment: 'pickup', address: '', deliveryFee: '', notes: '' });
  const [items, setItems] = useState(() => (order?.items || []).map(item => ({ variantId: item.variantId, qty: item.qty })));
  const [reserve, setReserve] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const change = (name, value) => setData(current => ({ ...current, [name]: value }));

  const variants = useMemo(() => new Map(products.flatMap(product => product.variants.map(variant => [variant.id, { variant, product }]))), [products]);
  // When editing an order that already holds stock, its own reservation is available to it again.
  const own = id => (editing && order.status !== 'new' ? order.items.filter(item => item.variantId === id).reduce((sum, item) => sum + item.qty, 0) : 0);
  const cap = id => (variants.get(id)?.variant.stock ?? 0) + own(id);
  const options = useMemo(() => products.flatMap(product => product.variants.filter(variant => variant.stock > 0 || own(variant.id) > 0).map(variant => ({
    value: variant.id, label: `${product.name}${variant.label ? ` · ${variant.label}` : ''} - ${money.format(variant.price)} (${variant.stock + own(variant.id)} left)`,
  }))), [products]);

  const add = id => { if (!id) return; setItems(list => list.some(item => item.variantId === id) ? list.map(item => item.variantId === id ? { ...item, qty: Math.min(cap(id), item.qty + 1) } : item) : [...list, { variantId: id, qty: 1 }]); };
  const step = (id, delta) => setItems(list => list.map(item => item.variantId === id ? { ...item, qty: Math.max(1, Math.min(cap(id), item.qty + delta)) } : item));
  const remove = id => setItems(list => list.filter(item => item.variantId !== id));

  const subtotal = items.reduce((sum, item) => sum + (variants.get(item.variantId)?.variant.price ?? order?.items.find(line => line.variantId === item.variantId)?.price ?? 0) * item.qty, 0);
  const fee = data.fulfilment === 'delivery' ? Number(data.deliveryFee) || 0 : 0;
  const problem = !data.customer.trim() ? 'Enter the customer name.' : data.phone.trim().length < 7 ? 'Enter the customer WhatsApp number.' : !items.length ? 'Add at least one item.'
    : data.fulfilment === 'delivery' && !data.address.trim() ? 'Enter the delivery address.' : '';

  const submit = async event => {
    event.preventDefault();
    if (problem || busy) return;
    setBusy(true); setError('');
    const body = { customer: data.customer.trim(), phone: data.phone.trim(), fulfilment: data.fulfilment, address: data.address.trim(), deliveryFee: fee, notes: data.notes.trim(), items, reserve };
    try { onSaved(editing ? await api.orders.update(order.id, body) : await api.orders.create(body), editing); }
    catch (cause) { setError(cause.message); setBusy(false); }
  };

  return <Backdrop z="z-50">
    <Dialog as="form" role="dialog" aria-label={editing ? `Edit order #WA-${order.number}` : 'New WhatsApp order'} onSubmit={submit} className="flex max-h-[calc(100dvh-32px)] w-[min(720px,100%)] flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b border-line px-5 py-4">
        <div className="min-w-0"><p className={eyebrow}>{editing ? `Order #WA-${order.number}` : 'WhatsApp order'}</p><h2 className="my-[3px] text-[19px] font-bold">{editing ? 'Edit order' : 'Log a WhatsApp order'}</h2><p className={muted}>Record what the customer asked for in the chat.</p></div>
        <button type="button" className={iconBtn} onClick={onClose} aria-label="Close"><X /></button>
      </header>

      <div className="grid min-h-0 flex-1 gap-3.5 overflow-y-auto p-5 max-[720px]:p-4">
        <div className="grid grid-cols-2 gap-3 max-[720px]:grid-cols-1">
          <label className={fieldLabel}>Customer name<input className={field} autoFocus value={data.customer} onChange={event => change('customer', event.target.value)} placeholder="Full name" /></label>
          <label className={fieldLabel}>WhatsApp number<input className={field} type="tel" value={data.phone} onChange={event => change('phone', event.target.value)} placeholder="+94 7X XXX XXXX" /></label>
        </div>

        <div className="grid grid-cols-[auto_1fr] items-end gap-3 max-[720px]:grid-cols-1">
          <div className={fieldLabel}>Pickup or delivery<Segmented wide label="Pickup or delivery" value={data.fulfilment} onChange={value => change('fulfilment', value)} options={[{ value: 'pickup', label: 'Pickup from shop' }, { value: 'delivery', label: 'Delivery' }]} /></div>
          {data.fulfilment === 'delivery' && <label className={fieldLabel}>Delivery fee (LKR) <small className="font-normal text-muted">collected separately from the POS sale</small><input className={field} type="number" min="0" step="0.01" value={data.deliveryFee} onChange={event => change('deliveryFee', event.target.value)} placeholder="0.00" /></label>}
        </div>
        {data.fulfilment === 'delivery' && <label className={fieldLabel}>Delivery address<input className={field} value={data.address} onChange={event => change('address', event.target.value)} placeholder="House / street / town" /></label>}

        <section className="flex flex-col gap-2.5 rounded-[10px] border border-line p-3">
          <div className={fieldLabel}>Items
            <SearchableSelect value="" onChange={(_event, value) => add(value)} options={options} placeholder="Search a product to add..." searchPlaceholder="Search products..." ariaLabel="Add an item" /></div>
          {items.length === 0 && <p className="py-3 text-center text-[12px] text-muted">No items yet.</p>}
          {items.map(item => {
            const entry = variants.get(item.variantId);
            const fallback = order?.items.find(line => line.variantId === item.variantId);
            const name = entry?.product.name || fallback?.name || 'Item';
            const label = entry?.variant.label ?? fallback?.label;
            const price = entry?.variant.price ?? fallback?.price ?? 0;
            return <div key={item.variantId} className="grid grid-cols-[36px_minmax(0,1fr)_auto_auto_28px] items-center gap-2.5 border-t border-[#efecec] pt-2.5 max-[520px]:grid-cols-[36px_minmax(0,1fr)_auto]">
              <Thumb src={entry?.variant.imageUrl || entry?.product.imageUrl || fallback?.imageUrl} name={name} accessory={entry ? isAccessory(entry.product) : false} />
              <span className="flex min-w-0 flex-col"><b className="truncate text-[12.5px] font-normal">{name}</b><small className="truncate text-[11px] text-muted">{label ? `${label} · ` : ''}{money.format(price)} each</small></span>
              <div className="flex items-center overflow-hidden rounded-lg border border-line">
                <button type="button" onClick={() => step(item.variantId, -1)} disabled={item.qty <= 1} aria-label={`Decrease ${name}`} className="grid h-[30px] w-7 place-items-center bg-soft disabled:opacity-40"><Minus weight="bold" size={12} /></button>
                <span className="min-w-7 text-center text-[12px] tabular-nums">{item.qty}</span>
                <button type="button" onClick={() => step(item.variantId, 1)} disabled={item.qty >= cap(item.variantId)} aria-label={`Increase ${name}`} className="grid h-[30px] w-7 place-items-center bg-soft disabled:opacity-40"><Plus weight="bold" size={12} /></button>
              </div>
              <strong className="min-w-[78px] text-right text-[12px] font-normal tabular-nums max-[520px]:hidden">{money.format(price * item.qty)}</strong>
              <button type="button" onClick={() => remove(item.variantId)} aria-label={`Remove ${name}`} className="grid size-7 place-items-center rounded-md text-muted transition hover:bg-[#ffdad5] hover:text-danger"><X size={13} /></button>
            </div>;
          })}
        </section>

        <label className={fieldLabel}>Notes <small className="font-normal text-muted">optional</small><input className={field} value={data.notes} onChange={event => change('notes', event.target.value)} placeholder="Colour preference, pickup time, gift wrap..." /></label>

        {!editing && <label className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-line bg-soft px-3 py-2.5 text-[12px]">
          <input type="checkbox" checked={reserve} onChange={event => setReserve(event.target.checked)} className="mt-0.5 size-4 accent-ink" />
          <span><b className="font-normal">Reserve the stock now</b><small className="block text-[11px] text-muted">The order is saved as Confirmed and the items are held so the POS cannot sell them. Untick to save it as New and confirm later.</small></span>
        </label>}
        {error && <p role="alert" className="flex items-start gap-1.5 rounded-lg border border-[#ffdcc3] bg-[#fff4ec] px-3 py-2 text-[12px] text-[#633000]"><Warning size={15} className="mt-px shrink-0" />{error}</p>}
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-line bg-soft px-5 py-3 max-[520px]:flex-col max-[520px]:items-stretch">
        <div className="flex flex-col text-[12px] text-muted"><span>Items {money.format(subtotal)}{fee > 0 && <> + delivery {money.format(fee)}</>}</span><b className="text-[16px] font-bold text-ink tabular-nums">{money.format(subtotal + fee)}</b></div>
        <div className="flex items-center gap-2">
          {problem && <span className="mr-1 text-[11.5px] text-gold-dark max-[520px]:hidden" role="status">{problem}</span>}
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button className={cx(btnPrimary)} disabled={Boolean(problem) || busy}><CheckCircle weight="bold" /> {busy ? 'Saving…' : editing ? 'Save changes' : 'Save order'}</button>
        </div>
      </footer>
    </Dialog>
  </Backdrop>;
}
