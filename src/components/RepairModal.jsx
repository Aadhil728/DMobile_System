import React, { useEffect, useState } from 'react';
import { Barcode, Camera, CheckCircle, Plus, Warning, X } from '@phosphor-icons/react';
import SearchableSelect from './SearchableSelect';
import DatePicker from './DatePicker';
import { Backdrop, Dialog } from './Modal';
import ScannerDialog from './BarcodeScanner';
import { checkImei } from '../utils/barcode';
import { api } from '../api';
import { REPAIR_FLOW } from './RepairTickets';
import { btnPrimary, btnSecondary, cx, eyebrow, field, fieldLabel, iconBtn, muted } from '../ui';

export default function RepairModal({ initialData, onClose, onSave }) {
  const editing = Boolean(initialData);
  const [data, setData] = useState(() => initialData
    ? { customer: initialData.customer, phone: initialData.phone, device: initialData.device, imei: initialData.imei, service: initialData.service, priority: initialData.priority, technician: initialData.technician, status: initialData.status, due: initialData.due, fee: String(initialData.fee) }
    : { customer: '', phone: '', device: '', imei: '', service: '', priority: 'Normal', technician: 'Unassigned', status: 'Received', due: '', fee: '' });
  const [scanning, setScanning] = useState(false);
  const imeiCheck = checkImei(data.imei);
  // Did we sell this phone? Looks the IMEI up in our own records once it is complete.
  const [history, setHistory] = useState(null);
  useEffect(() => {
    const imei = data.imei.trim();
    if (imei.length < 14) { setHistory(null); return undefined; }
    let live = true;
    const timer = window.setTimeout(() => api.units.lookup(imei).then(found => live && setHistory(found), () => live && setHistory({ unknown: true })), 350);
    return () => { live = false; window.clearTimeout(timer); };
  }, [data.imei]);
  const change = (name, value) => setData(current => ({ ...current, [name]: value }));
  const submit = event => { event.preventDefault(); onSave({ ...data, fee: Number(data.fee) || 0 }); };
  const wide = 'col-span-2 max-[720px]:col-span-1';
  return <Backdrop>
    <Dialog as="form" className="flex max-h-[calc(100dvh-32px)] w-[min(720px,100%)] flex-col gap-3.5 overflow-auto p-5 max-[720px]:p-4" onSubmit={submit}>
      <header className="flex items-center justify-between border-b border-line pb-3.5">
        <div className="min-w-0"><p className={eyebrow}>{editing ? `Ticket #REP-${initialData.id}` : 'Repair intake'}</p><h2 className="my-[3px] text-[19px] font-bold">{editing ? 'Edit repair ticket' : 'Create repair ticket'}</h2><p className={muted}>Record the customer, device, issue, and promised date.</p></div>
        <button type="button" className={iconBtn} onClick={onClose} aria-label="Close"><X /></button>
      </header>
      <div className="grid grid-cols-2 gap-3 max-[720px]:grid-cols-1">
        <label className={fieldLabel}>Customer name<input className={field} required autoFocus value={data.customer} onChange={event => change('customer', event.target.value)} placeholder="Full customer name" /></label>
        <label className={fieldLabel}>WhatsApp number<input className={field} required type="tel" value={data.phone} onChange={event => change('phone', event.target.value)} placeholder="+94 7X XXX XXXX" /></label>
        <label className={fieldLabel}>Device model<input className={field} required value={data.device} onChange={event => change('device', event.target.value)} placeholder="e.g. iPhone 15 Pro" /></label>
        <label className={fieldLabel}>IMEI / serial number<span className="flex gap-1.5"><span className="relative flex min-w-0 flex-1 items-center"><Barcode className="pointer-events-none absolute left-3 z-[1] size-4 text-muted" /><input className={cx(field, '!pl-[38px]')} required value={data.imei} onChange={event => change('imei', event.target.value)} placeholder="Scan or type IMEI" /></span><button type="button" onClick={() => setScanning(true)} aria-label="Scan IMEI with camera" title="Scan with camera" className="inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12px] transition hover:bg-soft active:scale-95"><Camera size={15} /> Scan</button></span>{imeiCheck && !imeiCheck.ok && <span className="flex items-center gap-1.5 text-[11px] font-normal text-[#8a4b00]"><Warning size={13} /> {imeiCheck.reason}</span>}
          {history && <span className={cx('flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[11.5px] font-normal leading-4', history.sale ? 'border-[#bfe8c4] bg-[#f0fbf1] text-[#004418]' : 'border-line bg-soft text-muted')}><CheckCircle size={14} weight={history.sale ? 'fill' : 'regular'} className="mt-px shrink-0" />
            {history.unknown ? 'Not bought from this shop (no record of this IMEI).'
              : history.sale ? <span>Sold by us: {history.product}{history.variant ? ` · ${history.variant}` : ''}, order #DM-{history.sale.number} on {new Date(history.sale.time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} ({Math.max(0, Math.floor((Date.now() - new Date(history.sale.time)) / 86400000))} days ago){history.sale.customer ? ` to ${history.sale.customer}` : ''}.</span>
              : <span>In our stock: {history.product}{history.variant ? ` · ${history.variant}` : ''} - not sold yet.</span>}</span>}</label>
        <label className={cx(fieldLabel, wide)}>Service / reported issue<input className={field} required value={data.service} onChange={event => change('service', event.target.value)} placeholder="e.g. OLED screen replacement" /></label>
        <label className={fieldLabel}>Priority<SearchableSelect value={data.priority} onChange={event => change('priority', event.target.value)} ariaLabel="Repair priority" options={['Normal', 'High', 'Urgent']} /></label>
        <label className={fieldLabel}>Assign technician<SearchableSelect value={data.technician} onChange={event => change('technician', event.target.value)} ariaLabel="Assign technician" options={['Unassigned', 'Yousef', 'Omar']} /></label>
        <label className={fieldLabel}>Initial status<SearchableSelect value={data.status} onChange={event => change('status', event.target.value)} ariaLabel="Initial repair status" options={editing ? REPAIR_FLOW : ['Received', 'Diagnosing', 'Awaiting parts', 'In repair']} /></label>
        <label className={fieldLabel}>Promised date<DatePicker required value={data.due} onChange={event => change('due', event.target.value)} min={editing ? undefined : new Date().toISOString().slice(0, 10)} ariaLabel="Promised date" placeholder="Select date" /></label>
        <label className={cx(fieldLabel, wide)}>Estimated repair fee (LKR)<input className={field} required type="number" min="0" step="0.01" value={data.fee} onChange={event => change('fee', event.target.value)} placeholder="0.00" /></label>
      </div>
      <footer className="flex justify-end gap-2 border-t border-line pt-[15px]">
        <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
        <button className={btnPrimary}>{editing ? <><CheckCircle weight="bold" /> Save changes</> : <><Plus weight="bold" /> Create ticket</>}</button>
      </footer>
    </Dialog>
    {scanning && <ScannerDialog title="Scan IMEI" hint="Point the camera at the IMEI barcode on the box or SIM tray" onScan={code => { change('imei', code.trim()); }} onClose={() => setScanning(false)} />}
  </Backdrop>;
}
