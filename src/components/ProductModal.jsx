import React, { useMemo, useState } from 'react';
import { Barcode, Camera, CheckCircle, Copy, ImageSquare, Plus, Trash, UploadSimple, Warning, X } from '@phosphor-icons/react';
import { CameraView } from './BarcodeScanner';
import { checkImei } from '../utils/barcode';
import SearchableSelect from './SearchableSelect';
import ImageDropzone, { toDataUrl } from './ImageDropzone';
import { Backdrop, Dialog } from './Modal';
import { cx, btnPrimary, btnSecondary, iconBtn, eyebrow, field, fieldLabel } from '../ui';

const PRESETS = [
  { label: 'Phone', names: ['Storage', 'Colour'] },
  { label: 'Case / cover', names: ['Model', 'Colour'] },
  { label: 'Charger / cable', names: ['Power', 'Colour'] },
  { label: 'Part / other', names: ['Model'] },
  { label: 'No options', names: [] },
];
const SUGGESTIONS = {
  Storage: ['64GB', '128GB', '256GB', '512GB', '1TB'],
  Colour: ['Black', 'White', 'Blue', 'Red', 'Pink', 'Green', 'Gold', 'Silver', 'Natural Titanium', 'Black Titanium', 'Desert Titanium', 'White Titanium'],
  Power: ['5W', '18W', '20W', '30W', '45W', '65W'],
};

let counter = 0;
const newKey = () => `v${Date.now()}-${counter++}`;
const blankVariant = () => ({ key: newKey(), options: {}, code: '', cost: '', price: '', stock: 1, imeis: [], imageUrl: '' });
const IMEI_RE = /^[A-Za-z0-9-]{6,30}$/;
const emptyProduct = () => ({ name: '', detail: '', condition: '', category: '', brand: '', imeiTracked: false, publish: true, imageUrl: '', hasVariants: false, optionNames: [], variants: [blankVariant()] });
const fromProduct = product => ({
  ...emptyProduct(), ...product,
  hasVariants: (product.optionNames?.length || 0) > 0 || (product.variants?.length || 0) > 1,
  optionNames: [...(product.optionNames || [])],
  variants: (product.variants?.length ? product.variants : [blankVariant()]).map(variant => ({ ...variant, stock: variant.onHand ?? variant.stock, key: variant.id || newKey(), options: { ...(variant.options || {}) }, imeis: [...(variant.imeis || [])] })),
});
const sectionCard = 'rounded-[10px] border border-line bg-white p-3.5 max-[520px]:p-3';
const chipTone = on => cx('rounded-full px-2.5 py-1 text-[10px] font-bold', on ? 'bg-[#c5ffc8] text-[#004418]' : 'bg-soft text-muted');
const miniBtn = 'grid size-8 place-items-center rounded-lg border border-line bg-white transition hover:enabled:bg-soft active:enabled:scale-90 disabled:cursor-not-allowed disabled:opacity-35 [&_svg]:size-3.5';
const dashedBtn = 'inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#b9b5b3] bg-white px-2.5 py-1.5 text-[11px] font-normal transition hover:border-[#8b8887] hover:bg-soft active:scale-[.97]';
const inputWhite = cx(field, '!h-9 !bg-white');
const withCurrent = (options, current) => current && !options.includes(current) ? [current, ...options] : options;

export default function ProductModal({ initialData, products = [], onClose, onSave }) {
  const editing = Boolean(initialData);
  const [data, setData] = useState(() => initialData ? fromProduct(initialData) : emptyProduct());
  const [scanned, setScanned] = useState(false);
  const [scanText, setScanText] = useState('');
  const [saving, setSaving] = useState(false);
  const [recentScans, setRecentScans] = useState([]);
  const [cameraOn, setCameraOn] = useState(false);
  const [scanNote, setScanNote] = useState(null);
  const [activeKey, setActiveKey] = useState(null);      // the variant the scanner adds IMEIs to
  const [imeiInputs, setImeiInputs] = useState({});

  const change = (field, value) => setData(current => ({ ...current, [field]: value }));
  const setVariant = (key, patch) => setData(current => ({ ...current, variants: current.variants.map(variant => variant.key === key ? { ...variant, ...patch } : variant) }));
  const setOption = (key, name, value) => setData(current => ({ ...current, variants: current.variants.map(variant => variant.key === key ? { ...variant, options: { ...variant.options, [name]: value } } : variant) }));

  // Variants off = one simple sellable item. On = options (Storage, Colour...) with one row per combination.
  const toggleVariants = on => { change('hasVariants', on); applyPreset(on ? PRESETS[0].names : []); };
  const applyPreset = names => setData(current => ({
    ...current,
    optionNames: names,
    // Keep values already typed, matching them to the new option names by position.
    variants: (names.length ? current.variants : current.variants.slice(0, 1)).map(variant => ({
      ...variant, options: Object.fromEntries(names.map((name, index) => [name, variant.options[name] ?? variant.options[current.optionNames[index]] ?? ''])),
    })),
  }));
  const renameOption = (index, next) => setData(current => {
    const old = current.optionNames[index];
    return { ...current, optionNames: current.optionNames.map((name, i) => i === index ? next : name),
      variants: current.variants.map(variant => { const { [old]: value = '', ...rest } = variant.options; return { ...variant, options: { ...rest, [next]: value } }; }) };
  });
  const addOption = () => setData(current => current.optionNames.length >= 3 ? current : { ...current, optionNames: [...current.optionNames, `Option ${current.optionNames.length + 1}`] });
  const removeOption = index => setData(current => {
    const name = current.optionNames[index];
    const names = current.optionNames.filter((_, i) => i !== index);
    return { ...current, optionNames: names, variants: (names.length ? current.variants : current.variants.slice(0, 1)).map(variant => { const { [name]: _removed, ...rest } = variant.options; return { ...variant, options: rest }; }) };
  });

  const addVariant = () => setData(current => ({ ...current, variants: [...current.variants, blankVariant()] }));
  const duplicateVariant = variant => setData(current => {
    const index = current.variants.findIndex(item => item.key === variant.key);
    const copy = { ...variant, key: newKey(), id: undefined, code: '', imageUrl: '', stock: 1, imeis: [] };
    return { ...current, variants: [...current.variants.slice(0, index + 1), copy, ...current.variants.slice(index + 1)] };
  });
  const removeVariant = key => setData(current => current.variants.length > 1 ? { ...current, variants: current.variants.filter(variant => variant.key !== key) } : current);
  const pickVariantImage = async (key, file) => { if (file && file.type.startsWith('image/')) setVariant(key, { imageUrl: await toDataUrl(file).catch(() => '') }); };

  // IMEIs already in stock under other products (this product's own units are in the form).
  const stockedElsewhere = useMemo(() => {
    const map = new Map();
    for (const product of products) {
      if (product.id === initialData?.id) continue;
      for (const variant of product.variants || []) for (const imei of variant.imeis || []) map.set(String(imei).toUpperCase(), `${product.name}${variant.label ? ` · ${variant.label}` : ''}`);
    }
    return map;
  }, [products, initialData]);

  /** Add typed / pasted / scanned IMEIs to one variant. Returns what happened so the scanner can report it. */
  const addImeis = (key, raw) => {
    const parts = [...new Set(String(raw).split(/[\s,;]+/).map(part => part.trim().toUpperCase()).filter(Boolean))];
    const taken = new Set(data.variants.flatMap(variant => variant.imeis.map(imei => imei.toUpperCase())));
    const added = []; let refusal = ''; let caution = '';
    for (const imei of parts) {
      if (!IMEI_RE.test(imei)) { refusal = `${imei} is not a valid IMEI / serial (6-30 letters, digits or dashes)`; continue; }
      if (taken.has(imei)) { refusal = `${imei} is already on this form`; continue; }
      if (stockedElsewhere.has(imei)) { refusal = `${imei} is already in stock as ${stockedElsewhere.get(imei)}`; continue; }
      const check = checkImei(imei);
      if (check && !check.ok) caution = `${imei}: ${check.reason}`;
      taken.add(imei); added.push(imei);
    }
    if (added.length) setData(current => ({ ...current, variants: current.variants.map(variant => variant.key === key ? { ...variant, imeis: [...variant.imeis, ...added] } : variant) }));
    const ok = added.length > 0;
    const message = ok ? `${added.length === 1 ? added[0] : `${added.length} IMEIs`} added${caution ? ` - check it: ${caution}` : ''}${refusal ? ` (${refusal})` : ''}` : refusal || 'Nothing to add';
    setScanNote({ ok: ok && !caution ? true : 'warn', message });
    setRecentScans(items => [...parts.slice(0, 3).map(code => ({ code, ok: added.includes(code), message: added.includes(code) ? 'Added to stock list' : refusal })), ...items].slice(0, 5));
    if (ok) setScanned(true);
    return { ok, message };
  };
  const removeImei = (key, imei) => setData(current => ({ ...current, variants: current.variants.map(variant => variant.key === key ? { ...variant, imeis: variant.imeis.filter(item => item !== imei) } : variant) }));

  // A scanned code fills the first variant without a barcode, or starts a new variant.
  // Codes already in the form or the catalogue are refused (barcodes are unique), and a bad IMEI is flagged.
  const applyScan = raw => {
    const value = String(raw).trim();
    if (!value) return;
    if (data.imeiTracked) { const key = data.variants.some(variant => variant.key === activeKey) ? activeKey : data.variants[0].key; addImeis(key, value); setScanText(''); return; }
    const log = (ok, message) => { setScanNote({ ok, message }); setRecentScans(items => [{ code: value, ok, message }, ...items.filter(item => item.code !== value)].slice(0, 5)); };
    if (data.variants.some(variant => variant.code.trim() === value)) { log(false, 'Already added to a variant on this form'); setScanText(''); return; }
    const owner = products.find(product => product.id !== initialData?.id && product.variants?.some(variant => variant.code === value));
    if (owner) { log(false, `Already in stock: ${owner.name}. Edit that product instead.`); setScanText(''); return; }
    const imei = checkImei(value);
    const slot = data.variants.find(variant => !variant.code);
    if (!slot && !data.optionNames.length) { log(false, 'Add an option (Storage, Colour...) before adding another variant'); return; }
    setData(current => {
      const empty = current.variants.find(variant => !variant.code);
      if (empty) return { ...current, variants: current.variants.map(variant => variant === empty ? { ...variant, code: value } : variant) };
      return { ...current, variants: [...current.variants, { ...blankVariant(), code: value }] };
    });
    log(true, imei && !imei.ok ? `Added, but check it: ${imei.reason}` : `Added ${value}${imei?.ok ? ' (valid IMEI)' : ''}`);
    if (imei && !imei.ok) setScanNote({ ok: 'warn', message: `Added, but check it: ${imei.reason}` });
    setScanned(true); setScanText('');
    if (!cameraOn) document.getElementById('product-upload-name')?.focus();
  };

  const suggestionsFor = name => [...new Set([...(SUGGESTIONS[name] || []), ...data.variants.map(variant => variant.options[name]).filter(Boolean)])];
  const codes = data.variants.map(variant => variant.code.trim().toLowerCase()).filter(Boolean);
  const problem = !data.name.trim() ? 'Enter a product name.'
    : !data.detail.trim() ? 'Add a short description.'
    : !editing && !(data.brand && data.category && data.condition) ? 'Choose a brand, category and condition.'
    : data.optionNames.some(name => !name.trim()) ? 'Every option needs a name.'
    : data.variants.some(variant => data.optionNames.some(name => !variant.options[name]?.trim())) ? 'Fill in every option value for each variant.'
    : !data.imeiTracked && data.variants.some(variant => !variant.code.trim()) ? 'Every variant needs a barcode or IMEI.'
    : new Set(codes).size !== codes.length ? 'Two variants share the same barcode.'
    : data.variants.some(variant => variant.price === '' || Number(variant.price) < 0) ? 'Every variant needs a selling price.'
    : '';
  const complete = !problem;

  const payload = () => { const { hasVariants, ...rest } = data; return { ...rest, optionNames: hasVariants ? data.optionNames.map(name => name.trim()) : [], variants: hasVariants ? data.variants : data.variants.slice(0, 1) }; };
  const submit = async event => { event.preventDefault(); if (!complete || saving) return; setSaving(true); await onSave(payload(), false); setSaving(false); };
  const saveNext = async () => {
    if (!complete || saving) return;
    setSaving(true);
    const ok = await onSave(payload(), true);
    setSaving(false);
    if (!ok) return;
    setRecentScans(items => [{ name: data.name, code: data.variants[0].code }, ...items].slice(0, 4));
    setData(emptyProduct()); setScanned(false);
  };

  const stockOfVariant = variant => data.imeiTracked ? variant.imeis.length : (Number(variant.stock) || 0);
  const totalStock = data.variants.reduce((sum, variant) => sum + stockOfVariant(variant), 0);

  const Switch = ({ checked, onChange, title, text, className = '' }) => <label className={cx('flex cursor-pointer items-center justify-between gap-4 rounded-[10px] border border-line bg-white px-3.5 py-3 max-[850px]:py-2.5', className)}>
    <span className="flex flex-1 flex-col gap-0.5"><b className="text-[12px] font-normal">{title}</b><small className="text-[11px] leading-4 text-muted max-[850px]:hidden">{text}</small></span>
    <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
    <i aria-hidden="true" className="relative h-[22px] w-[38px] shrink-0 rounded-full bg-[#cfcbc9] transition-colors after:absolute after:left-[3px] after:top-[3px] after:size-4 after:rounded-full after:bg-white after:shadow-[0_1px_2px_rgba(0,0,0,.25)] after:transition-transform after:duration-200 after:content-[''] peer-checked:bg-[#1f9d55] peer-checked:after:translate-x-4 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold" />
  </label>;
  const Verified = ({ on, off }) => <b className={chipTone(on)}>{on ? 'Scanned' : off}</b>;

  return <Backdrop className="!p-[18px] max-[850px]:!p-2.5">
    <Dialog as="form" onSubmit={submit} className="flex max-h-[calc(100dvh-36px)] w-[min(1080px,100%)] flex-col overflow-hidden bg-paper max-[850px]:max-h-[calc(100dvh-20px)]">
      <header className="z-[4] flex shrink-0 items-center justify-between gap-5 border-b border-ink/[.07] bg-paper/80 px-5 py-4 backdrop-blur-[18px] backdrop-saturate-[1.8] max-[520px]:px-3.5 max-[520px]:py-2.5">
        <div>
          <p className={cx(eyebrow, 'max-[520px]:hidden')}>{editing ? 'Catalogue update' : 'Catalogue intake'}</p>
          <h2 className="my-[3px] text-[17px] font-bold max-[520px]:my-0">{editing ? 'Edit product' : 'Add product'}</h2>
          <p className="text-[12px] text-muted max-[520px]:hidden">{editing ? 'Update details, pricing and stock for this item.' : 'Scan the box barcode, then fill in the details.'}</p>
        </div>
        <button type="button" className={iconBtn} onClick={onClose} aria-label="Close"><X /></button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(300px,5fr)_minmax(460px,7fr)] items-start gap-3.5 overflow-y-auto p-3.5 max-[850px]:grid-cols-1 max-[520px]:p-2.5">
        <div className="flex flex-col gap-3 max-[520px]:gap-2">
          <section className={sectionCard}>
            <div className="mb-3 flex max-[850px]:mb-2 items-center justify-between gap-2.5">
              <span className="flex items-center gap-[7px] text-[12px] font-bold"><Barcode size={18} className="text-gold" /> Barcode & IMEI scanner</span>
              <Verified on={scanned} off="Ready" />
            </div>
            {cameraOn
              ? <CameraView onScan={applyScan} className={cx('h-[218px] w-full border max-[850px]:h-[170px]', scanned ? 'border-gold' : 'border-[#45474a]')} />
              : <div className={cx('flex min-h-[218px] flex-col items-center justify-center gap-3 rounded-[9px] border bg-[#1a1c1e] max-[850px]:hidden p-5 text-[#f1f0f3]', scanned ? 'border-gold' : 'border-[#45474a]')}>
                  <div className="flex size-[132px] flex-col items-center justify-center gap-[7px] rounded-[9px] border-2 border-dashed border-[#ffba46] text-[#ffba46]"><Barcode size={42} /><span className="text-[10px] font-medium">CAMERA OFF</span></div>
                  <p className="max-w-[260px] text-center text-[11px] leading-[17px] text-[#d0cccb]">{scanned ? 'Code captured and added to a variant' : 'Start the camera to scan a box barcode or IMEI, or use a USB scanner below'}</p>
                </div>}
            <div className="mt-2.5 max-[850px]:hidden">
              <button type="button" className={cx(cameraOn ? btnSecondary : btnPrimary, '!h-9 w-full !text-[11px]')} onClick={() => setCameraOn(on => !on)}><Camera /> {cameraOn ? 'Stop camera' : 'Start camera'}</button>
            </div>
            {scanNote && <p aria-live="polite" className={cx('mt-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[11px]', scanNote.ok === true ? 'border-[#bfe8c4] bg-[#f0fbf1] text-[#004418]' : 'border-[#ffdcc3] bg-[#fff4ec] text-[#633000]')}>{scanNote.ok === true ? <CheckCircle size={15} weight="fill" className="mt-px shrink-0" /> : <Warning size={15} className="mt-px shrink-0" />}<span>{scanNote.message}</span></p>}
            <label className="mt-[11px] flex flex-col gap-1 border-t border-line pt-[11px] text-[11px] font-medium text-muted max-[850px]:mt-0 max-[850px]:border-0 max-[850px]:pt-0"><span className="max-[850px]:hidden">Or scan / paste a barcode or 15-digit IMEI</span><span className="min-[851px]:hidden">Barcode or IMEI</span>
              <div className="flex gap-1.5">
                <input className={field} value={scanText} onChange={event => setScanText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); applyScan(scanText); } }} placeholder="359482109483888" />
                <button type="button" onClick={() => applyScan(scanText)} className="h-[34px] rounded-lg border border-line bg-white px-3 text-[11px] font-normal text-ink transition hover:bg-soft active:scale-95">Add</button>
                <button type="button" onClick={() => setCameraOn(on => !on)} aria-label={cameraOn ? 'Stop camera' : 'Start camera'} title={cameraOn ? 'Stop camera' : 'Start camera'} className={cx('grid size-[34px] shrink-0 place-items-center rounded-lg border min-[851px]:hidden [&_svg]:size-4', cameraOn ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink')}><Camera /></button>
              </div>
            </label>
          </section>
          {recentScans.length > 0 && <section className={sectionCard}>
            <h3 className="mb-[9px] text-[10px] font-bold uppercase tracking-[.06em] text-muted">Scanned this session</h3>
            {recentScans.map(item => <div key={item.code} className="mt-1.5 flex items-center justify-between gap-2 rounded-[7px] border border-line bg-soft p-2">
              <span className="flex min-w-0 flex-col"><b className="truncate text-[11px]">{item.code}</b><small className="truncate text-[10px] font-medium text-muted">{item.message}</small></span>
              <i className={cx('shrink-0 rounded-full px-2 py-[3px] text-[10px] font-bold not-italic', item.ok ? 'bg-[#c5ffc8]/50 text-[#004418]' : 'bg-[#ffdcc3]/60 text-[#633000]')}>{item.ok ? 'ADDED' : 'REFUSED'}</i>
            </div>)}
          </section>}
        </div>

        <section className={cx(sectionCard, '!p-4')}>
          <div className="mb-3 flex items-center justify-between gap-2.5 border-b border-line pb-[11px]">
            <span><h3 className="mb-[3px] text-[14px] font-bold">Product details & media</h3><p className="text-[11px] text-muted">Name, photo, price and stock</p></span>
            <Verified on={scanned} off="Manual" />
          </div>
          <ImageDropzone value={data.imageUrl} onChange={url => change('imageUrl', url)} label="Main product photo" />
          <div className="mt-3 grid grid-cols-2 items-start gap-2.5">
            <label className={cx(fieldLabel, 'col-span-2')}>Product name<input className={field} id="product-upload-name" required value={data.name} onChange={event => change('name', event.target.value)} placeholder="e.g. iPhone 16 Pro" /></label>
            <label className={fieldLabel}>Brand<SearchableSelect required value={data.brand} onChange={event => change('brand', event.target.value)} placeholder="Select brand" searchPlaceholder="Search brands..." ariaLabel="Brand" options={withCurrent(['Apple', 'Samsung', 'Google', 'Xiaomi', 'Huawei', 'Other'], data.brand)} /></label>
            <label className={fieldLabel}>Category<SearchableSelect required value={data.category} onChange={event => change('category', event.target.value)} placeholder="Select category" searchPlaceholder="Search categories..." ariaLabel="Category" options={withCurrent(['New phones', 'Pre-owned devices', 'Accessories', 'Repair parts'], data.category)} /></label>
            <label className={cx(fieldLabel, 'col-span-2')}>Description<input className={field} required value={data.detail} onChange={event => change('detail', event.target.value)} placeholder="Key specifications shared by every variant" /></label>
            <label className={cx(fieldLabel, 'col-span-2')}>Condition / battery health<SearchableSelect required value={data.condition} onChange={event => change('condition', event.target.value)} placeholder="Select condition" searchPlaceholder="Search conditions..." ariaLabel="Condition or battery health" options={withCurrent(['Sealed new · 100% battery', 'Grade A+ · 97% battery', 'Grade A · 92% battery', 'Accessory', 'OEM repair part'], data.condition)} /></label>
          </div>

          <Switch className="mt-3.5" checked={data.imeiTracked} onChange={event => change('imeiTracked', event.target.checked)} title="Track each phone by IMEI" text="Every unit has its own IMEI / serial number. Stock is the number of IMEIs, and the POS asks which unit is being sold." />
          {data.imeiTracked && editing && !initialData?.imeiTracked && totalStock > 0 && <p className="mt-2 rounded-lg border border-[#ffdcc3] bg-[#fff4ec] px-3 py-2 text-[11px] text-[#633000]">This product is currently counted as {initialData.stock} units. After you turn tracking on, add the IMEI of every phone you have - the stock count will become the number of IMEIs.</p>}
          <div className="mt-3.5 flex flex-col gap-2.5 border-t border-line pt-3.5">
            <Switch checked={data.hasVariants} onChange={event => toggleVariants(event.target.checked)} title="This product has variants" text="Turn on if it comes in different colours, storage sizes or models. Each combination gets its own price, barcode and stock." />
            <p className="text-[11px] text-muted">{data.hasVariants ? `${data.variants.length} ${data.variants.length === 1 ? 'variant' : 'variants'} · ` : ''}{totalStock} {totalStock === 1 ? 'unit' : 'units'} in total{data.imeiTracked ? ' · scanner adds IMEIs to the highlighted item' : ''}</p>
            {data.hasVariants && <div className="flex flex-col gap-2.5 rounded-[10px] border border-line bg-soft p-3">
              <span className="text-[11px] font-normal">Options</span>
              <div className="flex flex-wrap gap-1.5">{PRESETS.map(preset => <button type="button" key={preset.label} onClick={() => applyPreset(preset.names)}
                className={cx('rounded-full border px-[11px] py-[5px] text-[11px] font-medium transition active:scale-[.97]', preset.names.join() === data.optionNames.join() ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-[#8b8887] hover:bg-soft')}>{preset.label}</button>)}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {data.optionNames.map((name, index) => <span key={index} className="inline-flex items-center overflow-hidden rounded-lg border border-line bg-white transition focus-within:border-gold">
                  <input value={name} onChange={event => renameOption(index, event.target.value)} aria-label={`Option ${index + 1} name`} maxLength={40} className="h-[30px] w-[110px] bg-transparent px-2 text-[12px] font-normal outline-none" />
                  <button type="button" onClick={() => removeOption(index)} aria-label={`Remove option ${name}`} className="grid h-[30px] w-[26px] place-items-center text-muted transition hover:bg-[#ffdad5] hover:text-danger"><X size={12} /></button>
                </span>)}
                {data.optionNames.length < 3 && <button type="button" className={dashedBtn} onClick={addOption}><Plus weight="bold" /> Add option</button>}
              </div>
            </div>}

            <div className="flex flex-col gap-2">
              {data.variants.map((variant, index) => <div key={variant.key} onFocusCapture={() => setActiveKey(variant.key)} className={cx('grid gap-3 rounded-[10px]', data.hasVariants ? 'relative grid-cols-[64px_minmax(0,1fr)_auto] max-[520px]:grid-cols-1' : 'grid-cols-1', ' border bg-white p-3 shadow-[0_1px_0_rgba(17,19,21,.03)] transition focus-within:border-[#c9a24a]', data.imeiTracked && (activeKey ?? data.variants[0].key) === variant.key ? 'border-[#c9a24a]' : 'border-line')}>
                {data.hasVariants && <label className="group relative grid size-16 cursor-pointer place-items-center overflow-hidden rounded-[9px] border border-dashed border-[#b9b5b3] bg-soft text-[#9a9795] max-[520px]:size-12" title="Upload a photo for this variant">
                  {variant.imageUrl ? <img className="size-full object-cover" src={variant.imageUrl} alt="" /> : <ImageSquare size={22} />}
                  <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={event => { pickVariantImage(variant.key, event.target.files?.[0]); event.target.value = ''; }} />
                  <span className="absolute inset-0 hidden place-items-center bg-ink/55 text-white group-hover:grid"><UploadSimple /></span>
                </label>}
                <div className="flex min-w-0 flex-col gap-2.5">
                  {data.optionNames.length > 0 && <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${data.optionNames.length}, minmax(0, 1fr))` }}>
                    {data.optionNames.map(name => <label key={name} className="flex min-w-0 flex-col gap-[5px] text-[11px] font-medium text-[#5f5b59]">{name || 'Option'}<SearchableSelect allowCustom tone="white" value={variant.options[name] || ''} onChange={(event, value) => setOption(variant.key, name, value)} options={suggestionsFor(name)} placeholder={SUGGESTIONS[name]?.[0] ? `e.g. ${SUGGESTIONS[name][0]}` : 'Select or type'} searchPlaceholder={`Search or type a ${(name || 'value').toLowerCase()}...`} ariaLabel={name} /></label>)}
                  </div>}
                  <div className="flex gap-2.5 max-[700px]:flex-wrap">
                    {[
                      [data.imeiTracked ? 'Model barcode (optional)' : 'Barcode / IMEI', 'code', 'text', data.imeiTracked ? 'Auto-generated if empty' : '359482109483888', 'flex-[2.2]'],
                      ['Cost (LKR)', 'cost', 'number', '0.00', 'flex-1'],
                      ['Price (LKR)', 'price', 'number', '0.00', 'flex-1'],
                      ...(data.imeiTracked ? [] : [['Stock', 'stock', 'number', '', 'flex-[.6]']]),
                    ].map(([label, key, type, placeholder, grow]) => <label key={key} className={cx('flex min-w-0 flex-col gap-[5px] text-[11px] font-medium text-[#5f5b59] max-[700px]:basis-[45%]', grow)}>{label}
                      <input className={cx(inputWhite, type === 'number' && 'tabular-nums')} required={key !== 'cost' && !(data.imeiTracked && key === 'code')} type={type} {...(type === 'number' ? { min: 0, step: key === 'stock' ? 1 : '0.01' } : {})} value={variant[key]} onChange={event => setVariant(variant.key, { [key]: event.target.value })} placeholder={placeholder} />
                    </label>)}
                  </div>
                  {data.imeiTracked && <div className="flex flex-col gap-1.5 rounded-lg border border-line bg-soft p-2.5">
                    <span className="flex items-center justify-between text-[11px] font-medium text-[#5f5b59]">IMEIs in stock<b className="rounded-full bg-white px-2 py-0.5 text-[11px] font-normal tabular-nums text-ink">{variant.imeis.length} {variant.imeis.length === 1 ? 'unit' : 'units'}</b></span>
                    {variant.imeis.length > 0 && <div className="flex max-h-[112px] flex-wrap gap-1.5 overflow-y-auto">{variant.imeis.map(imei => <span key={imei} className="inline-flex items-center overflow-hidden rounded-md border border-line bg-white text-[11px] tabular-nums">
                      <span className="px-2 py-1">{imei}</span><button type="button" onClick={() => removeImei(variant.key, imei)} aria-label={`Remove IMEI ${imei}`} className="grid h-full w-6 place-items-center self-stretch text-muted transition hover:bg-[#ffdad5] hover:text-danger"><X size={11} /></button></span>)}</div>}
                    <input className={inputWhite} value={imeiInputs[variant.key] || ''} onChange={event => setImeiInputs(current => ({ ...current, [variant.key]: event.target.value }))}
                      onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); const result = addImeis(variant.key, imeiInputs[variant.key] || ''); if (result.ok) setImeiInputs(current => ({ ...current, [variant.key]: '' })); } }}
                      onPaste={event => { const text = event.clipboardData.getData('text'); if (/[\s,;]/.test(text.trim())) { event.preventDefault(); addImeis(variant.key, text); } }}
                      placeholder="Type, paste a list, or scan IMEIs - press Enter" aria-label={`Add IMEIs to variant ${index + 1}`} />
                  </div>}
                </div>
                {data.hasVariants && <div className="flex flex-col gap-1 max-[520px]:absolute max-[520px]:right-3 max-[520px]:top-3 max-[520px]:flex-row">
                  <button type="button" className={miniBtn} onClick={() => duplicateVariant(variant)} aria-label={`Duplicate variant ${index + 1}`} title="Duplicate (copies price, clears barcode)" disabled={!data.optionNames.length}><Copy /></button>
                  <button type="button" className={cx(miniBtn, 'text-danger')} onClick={() => removeVariant(variant.key)} aria-label={`Remove variant ${index + 1}`} title="Remove variant" disabled={data.variants.length === 1}><Trash /></button>
                </div>}
              </div>)}
            </div>
            {data.optionNames.length > 0 && <button type="button" className={cx(dashedBtn, 'w-full justify-center !py-2.5')} onClick={addVariant}><Plus weight="bold" /> Add another variant</button>}
          </div>

          <Switch className="mt-3" checked={data.publish} onChange={event => change('publish', event.target.checked)} title="Publish to WhatsApp e-commerce storefront" text="Make this product immediately bookable on mobile and web storefronts" />
        </section>
      </div>

      <footer className="flex shrink-0 items-center justify-end gap-2.5 border-t border-ink/[.07] bg-paper/80 px-3.5 py-3 backdrop-blur-[18px] backdrop-saturate-[1.8] max-[520px]:flex-wrap max-[520px]:items-stretch">
        {problem && <span className="mr-auto self-center text-[11px] text-gold-dark max-[520px]:mr-0 max-[520px]:w-full" role="status">{problem}</span>}
        {!editing && <button type="button" className={cx(btnSecondary, '!h-[38px] !rounded-[9px] !px-4 max-[520px]:flex-1')} disabled={!complete || saving} onClick={saveNext}>Save & add next</button>}
        <button className={cx(btnPrimary, '!h-[38px] !rounded-[9px] !px-4 max-[520px]:flex-1')} disabled={!complete || saving}><UploadSimple /> {saving ? 'Saving…' : editing ? 'Save changes' : 'Save product'}</button>
      </footer>
    </Dialog>
  </Backdrop>;
}
