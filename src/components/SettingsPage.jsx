import React, { useEffect, useState } from 'react';
import { FloppyDisk, Storefront, Receipt as ReceiptIcon, Bell } from '@phosphor-icons/react';
import { Page, PageHeader } from './Page';
import { Card } from './Cards';
import ImageDropzone from './ImageDropzone';
import { Receipt } from './ReceiptDialog';
import { cx, btnPrimary, btnSecondary, field, fieldLabel } from '../ui';
import { ShopProvider } from '../utils/shop';

const SAMPLE_SALE = () => ({
  id: 1001, time: new Date().toISOString(), cashier: 'Store Administrator', customer: '', subtotal: 344400, discount: 0, tax: 0, total: 344400, cash: 344400, card: 0, change: 0,
  items: [
    { id: 'a', name: 'iPhone 16 Pro', label: '256GB · Natural Titanium', code: '359482109483712', qty: 1, price: 329700 },
    { id: 'b', name: 'MagSafe 15W Pad', label: 'White', code: 'ACC-MAG-15W', qty: 1, price: 14700 },
  ],
});

function Section({ icon, title, text, children }) {
  return <Card className="p-5">
    <div className="mb-4 flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-soft text-ink [&_svg]:size-[18px]">{icon}</span>
      <div><h2 className="text-[15px] font-bold leading-5">{title}</h2><p className="text-[12px] leading-4 text-muted">{text}</p></div>
    </div>
    {children}
  </Card>;
}

export default function SettingsPage({ shop, lowLimit, canEdit, onSaveShop, onSaveLimit }) {
  const [form, setForm] = useState(shop);
  const [limit, setLimit] = useState(String(lowLimit));
  const [logoChanged, setLogoChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setForm(shop); setLogoChanged(false); }, [shop]);
  useEffect(() => setLimit(String(lowLimit)), [lowLimit]);

  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }));
  const dirtyShop = logoChanged || ['name', 'tagline', 'address', 'phone', 'whatsapp', 'mapsUrl', 'footer', 'note'].some(key => form[key] !== shop[key]);
  const limitNumber = Number(limit);
  const limitValid = limit !== '' && Number.isInteger(limitNumber) && limitNumber >= 0 && limitNumber <= 1000;
  const dirtyLimit = limitValid && limitNumber !== lowLimit;
  const valid = form.name.trim() && (limit === '' || limitValid);

  const save = async event => {
    event.preventDefault();
    if (!canEdit || saving || !valid) return;
    setSaving(true);
    try {
      if (dirtyShop) await onSaveShop({ ...form, logo: logoChanged ? (form.logo === shop.logo ? undefined : form.logo) : undefined });
      if (dirtyLimit) await onSaveLimit(limitNumber);
    } finally { setSaving(false); }
  };

  const input = key => ({ className: field, value: form[key] ?? '', onChange: set(key), disabled: !canEdit });
  const preview = { ...form, logo: form.logo || shop.logo };

  return <Page>
    <PageHeader eyebrow="Store" title="Settings" text="Your shop details appear on every receipt. Changes apply as soon as you save." />
    <form onSubmit={save} className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-4 max-[1100px]:grid-cols-1">
      <div className="flex flex-col gap-4">
        <Section icon={<Storefront />} title="Shop profile" text="Name, logo and contact details.">
          <ImageDropzone value={form.logo} onChange={url => { setForm(current => ({ ...current, logo: url || '' })); setLogoChanged(true); }} label="Shop logo" />
          <div className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
            <label className={fieldLabel}>Shop name<input {...input('name')} maxLength={60} required placeholder="e.g. DMOBILE" /></label>
            <label className={fieldLabel}>Tagline<input {...input('tagline')} maxLength={100} placeholder="Mobile phones · Accessories · Repairs" /></label>
            <label className={cx(fieldLabel, 'col-span-2 max-[640px]:col-span-1')}>Address<input {...input('address')} maxLength={200} placeholder="Street, city" /></label>
            <label className={fieldLabel}>Phone<input {...input('phone')} maxLength={40} placeholder="+94 11 234 5678" /></label>
            <label className={fieldLabel}>WhatsApp<input {...input('whatsapp')} maxLength={40} placeholder="+94 77 123 4567" /></label>
            <label className={cx(fieldLabel, 'col-span-2 max-[640px]:col-span-1')}>Google Maps link<input {...input('mapsUrl')} type="url" maxLength={500} placeholder="https://maps.app.goo.gl/..." required /></label>
          </div>
        </Section>
        <Section icon={<ReceiptIcon />} title="Receipt text" text="Printed at the bottom of every receipt.">
          <div className="grid gap-3">
            <label className={fieldLabel}>Thank-you message<input {...input('footer')} maxLength={120} /></label>
            <label className={fieldLabel}>Small print<input {...input('note')} maxLength={200} /></label>
          </div>
        </Section>
        <Section icon={<Bell />} title="Stock alerts" text="Variants with this many units or fewer count as low stock everywhere, and trigger a notification.">
          <label className={cx(fieldLabel, 'max-w-[220px]')}>Low-stock level (units)
            <input className={field} type="number" min="0" max="1000" step="1" value={limit} onChange={event => setLimit(event.target.value)} disabled={!canEdit} />
          </label>
        </Section>
        {canEdit && <div className="sticky bottom-3 z-[5] flex items-center justify-end gap-3 rounded-xl border border-line bg-white/85 p-3 backdrop-blur-[14px]">
          <span className="mr-auto text-[12px] text-muted" role="status">{!valid ? 'Enter a shop name and a valid low-stock level.' : dirtyShop || dirtyLimit ? 'You have unsaved changes.' : 'All changes saved.'}</span>
          <button type="button" className={btnSecondary} disabled={saving || !(dirtyShop || dirtyLimit)} onClick={() => { setForm(shop); setLogoChanged(false); setLimit(String(lowLimit)); }}>Discard</button>
          <button className={btnPrimary} disabled={saving || !valid || !(dirtyShop || dirtyLimit)}><FloppyDisk /> {saving ? 'Saving…' : 'Save settings'}</button>
        </div>}
      </div>

      <aside className="sticky top-5 max-[1100px]:static" aria-label="Receipt preview">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[.08em] text-muted">Receipt preview</p>
        <div className="rounded-xl bg-[#ece9e7] p-4"><ShopProvider value={preview}><Receipt sale={SAMPLE_SALE()} /></ShopProvider></div>
      </aside>
    </form>
  </Page>;
}
