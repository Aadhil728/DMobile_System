import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ChatText, Check, CheckCircle, Copy, Printer, X } from '@phosphor-icons/react';
import { money } from '../utils/money';
import { useShop } from '../utils/shop';
import { smsLink } from '../utils/sms';
import { Backdrop, Dialog } from './Modal';
import { btnPrimary, btnSecondary, iconBtn, cx } from '../ui';

const dateText = date => date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const timeText = date => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const plain = value => money.format(value).replace('LKR', '').trim();

const dash = 'border-[#777]';
const Row = ({ label, children, className = '' }) => <div className={cx('flex justify-between gap-2.5', className)}><span>{label}</span><b className="font-normal">{children}</b></div>;
const customerLines = sale => {
  const name = (sale.customerName || '').trim();
  const phone = (sale.customer || '').trim();
  if (name) return [['Customer', name], phone && ['Phone', phone]];
  return phone ? [['Customer', phone]] : [];
};

function ShopHeader() {
  const shop = useShop();
  return (
    <header className={cx('border-b border-dashed pb-3 text-center', dash)}>
    <img src={shop.logo} alt="" className="mx-auto mb-1.5 block size-[58px] object-contain print:grayscale print:contrast-[1.15]" />
    <h3 className="text-[17px] font-extrabold tracking-[.14em]">{shop.name}</h3>
    <p className="mt-0.5 text-[9.5px] text-[#444]">{shop.tagline}</p>
    {shop.address && <p className="mt-0.5 text-[9.5px] text-[#444]">{shop.address}</p>}
    {shop.mapsUrl && <p className="mt-0.5 break-all text-[8.5px] text-[#555]">{shop.mapsUrl}</p>}
    {(shop.phone || shop.whatsapp) && <p className="mt-0.5 text-[9.5px] text-[#444]">{[shop.phone && `Tel ${shop.phone}`, shop.whatsapp && `WhatsApp ${shop.whatsapp}`].filter(Boolean).join(' · ')}</p>}
  </header>
  );
}

/** The receipt itself: black and white, 80mm wide, so it prints cleanly on a thermal printer. */
export function Receipt({ sale }) {
  const shop = useShop();
  const time = new Date(sale.time);
  const units = sale.items.reduce((sum, item) => sum + item.qty, 0);
  const paid = [['Cash', sale.cash], ['Card', sale.card]].filter(([, amount]) => amount > 0);
  const meta = [['Receipt', `#DM-${sale.id}`], ['Date', dateText(time)], ['Time', timeText(time)], sale.cashier && ['Cashier', sale.cashier], ...customerLines(sale)].filter(Boolean);
  const small = 'block text-[9.5px] leading-[1.45] text-[#555]';
  return <div className="mx-auto w-full max-w-[302px] bg-white px-4 pb-4 pt-[18px] text-[11px] leading-[1.45] text-[#111] shadow-[0_2px_10px_rgba(0,0,0,.12)] print:w-[80mm] print:max-w-none print:px-5 print:pb-6 print:pt-4 print:shadow-none">
    <ShopHeader />
    <div className="mb-2 mt-3 text-center text-[10px] font-bold tracking-[.2em]">SALES RECEIPT</div>
    <dl className={cx('mb-2.5 grid gap-0.5 border-b border-dashed pb-2.5', dash)}>
      {meta.map(([label, value]) => <div key={label} className="flex justify-between gap-2.5"><dt className="shrink-0 text-[#555]">{label}</dt><dd className="max-w-[68%] break-words text-right font-normal">{value}</dd></div>)}
    </dl>
    <table className="w-full min-w-0 border-collapse">
      <thead><tr>{['Item', 'Qty', 'Amount'].map((head, index) => <th key={head} className={cx('border-0 bg-transparent pb-[5px] text-left text-[9px] font-bold uppercase tracking-[.08em] text-[#555]', index > 0 && 'whitespace-nowrap pl-2 text-right')}>{head}</th>)}</tr></thead>
      <tbody>
        {sale.items.map((item, index) => <tr key={`${item.variantId || item.id}-${index}`}>
          <td className="border-t border-dotted border-[#bbb] py-[5px] align-top"><b className="block text-[11.5px] font-bold">{item.name}</b>{item.returned > 0 && <small className={cx(small, '!text-[#111] font-bold')}>Returned {item.returned} of {item.qty}</small>}{item.label && <small className={small}>{item.label}</small>}{item.imei && <small className={small}>IMEI {item.imei}</small>}{item.qty > 1 && <small className={small}>{plain(item.price)} each</small>}</td>
          <td className="whitespace-nowrap border-t border-dotted border-[#bbb] py-[5px] pl-2 text-right align-top">{item.qty}</td>
          <td className="whitespace-nowrap border-t border-dotted border-[#bbb] py-[5px] pl-2 text-right align-top">{plain(item.price * item.qty)}</td>
        </tr>)}
      </tbody>
    </table>
    <div className={cx('mt-2 grid gap-[3px] border-t border-dashed pt-2', dash)}>
      <Row label={`Subtotal (${units} ${units === 1 ? 'item' : 'items'})`}>{money.format(sale.subtotal)}</Row>
      {sale.discount > 0 && <Row label="Discount">−{money.format(sale.discount)}</Row>}
      {sale.tax > 0 && <Row label="Tax">{money.format(sale.tax)}</Row>}
      <div className="mt-[5px] flex justify-between gap-2.5 border-y-2 border-[#111] py-[7px] text-[14px] font-extrabold"><span>TOTAL</span><b className="font-extrabold">{money.format(sale.total)}</b></div>
    </div>
    <div className="mt-2 grid gap-[3px]">
      {paid.map(([label, amount]) => <Row key={label} label={`Paid by ${label}`}>{money.format(amount)}</Row>)}
      {sale.change > 0 && <Row label="Change">{money.format(sale.change)}</Row>}
    </div>
    {sale.refunds?.length > 0 && <div className={cx('mt-2 grid gap-[3px] border-t border-dashed pt-2', dash)}>
      {sale.refunds.map(refund => <Row key={refund.number} label={`Refund ${dateText(new Date(refund.time))} (${refund.method})`}>-{money.format(refund.amount)}</Row>)}
      <div className="mt-1 flex justify-between gap-2.5 text-[12px] font-bold"><span>NET PAID</span><b className="font-bold">{money.format(sale.total - sale.refunded)}</b></div>
    </div>}
    <footer className={cx('mt-3.5 border-t border-dashed pt-3 text-center', dash)}>
      <b className="text-[11px] font-bold">{shop.footer}</b>
      <p className="mt-1 text-[9px] text-[#555]">{shop.note}</p>
    </footer>
  </div>;
}

/** Slip handed to the customer for a refund. */
export function RefundSlip({ sale, refund }) {
  const time = new Date(refund.time);
  const lines = refund.items.map(entry => ({ ...sale.items.find(item => item.itemId === entry.itemId), ...entry })).filter(line => line.name);
  const meta = [['Refund', `#RF-${refund.number}`], ['Original receipt', `#DM-${sale.id}`], ['Date', dateText(time)], ['Time', timeText(time)], refund.cashier && ['Processed by', refund.cashier], ...customerLines(sale)].filter(Boolean);
  const small = 'block text-[9.5px] leading-[1.45] text-[#555]';
  return <div className="mx-auto w-full max-w-[302px] bg-white px-4 pb-4 pt-[18px] text-[11px] leading-[1.45] text-[#111] shadow-[0_2px_10px_rgba(0,0,0,.12)] print:w-[80mm] print:max-w-none print:px-5 print:pb-6 print:pt-4 print:shadow-none">
    <ShopHeader />
    <div className="mb-2 mt-3 text-center text-[10px] font-bold tracking-[.2em]">REFUND RECEIPT</div>
    <dl className={cx('mb-2.5 grid gap-0.5 border-b border-dashed pb-2.5', dash)}>
      {meta.map(([label, value]) => <div key={label} className="flex justify-between gap-2.5"><dt className="shrink-0 text-[#555]">{label}</dt><dd className="max-w-[68%] break-words text-right font-normal">{value}</dd></div>)}
    </dl>
    <table className="w-full min-w-0 border-collapse">
      <thead><tr>{['Returned item', 'Qty', 'Amount'].map((head, index) => <th key={head} className={cx('border-0 bg-transparent pb-[5px] text-left text-[9px] font-bold uppercase tracking-[.08em] text-[#555]', index > 0 && 'whitespace-nowrap pl-2 text-right')}>{head}</th>)}</tr></thead>
      <tbody>{lines.map(line => <tr key={line.itemId}>
        <td className="border-t border-dotted border-[#bbb] py-[5px] align-top"><b className="block text-[11.5px] font-bold">{line.name}</b>{line.label && <small className={small}>{line.label}</small>}{line.imei && <small className={small}>IMEI {line.imei}</small>}</td>
        <td className="whitespace-nowrap border-t border-dotted border-[#bbb] py-[5px] pl-2 text-right align-top">{line.qty}</td>
        <td className="whitespace-nowrap border-t border-dotted border-[#bbb] py-[5px] pl-2 text-right align-top">{plain(line.amount)}</td>
      </tr>)}</tbody>
    </table>
    <div className="mt-[5px] flex justify-between gap-2.5 border-y-2 border-[#111] py-[7px] text-[14px] font-extrabold"><span>REFUNDED</span><b className="font-extrabold">{money.format(refund.amount)}</b></div>
    <div className="mt-2 grid gap-[3px]"><Row label="Refunded by">{refund.method}</Row>{refund.reason && <Row label="Reason">{refund.reason}</Row>}</div>
    <footer className={cx('mt-3.5 border-t border-dashed pt-3 text-center', dash)}><b className="text-[11px] font-bold">Please keep this slip for your records.</b></footer>
  </div>;
}

/** Preview dialog with Print. A separate copy is rendered outside the app so printing gives one clean page. */
export default function ReceiptDialog({ sale, onClose, heading = 'Receipt', subheading, primary, slip, extra }) {
  const body = slip || <Receipt sale={sale} />;
  const shop = useShop();
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const customer = (sale.customer || '').trim();
  const customerName = (sale.customerName || '').trim();
  const firstName = customerName.split(/\s+/)[0] || '';
  const receiptUrl = sale.publicToken ? `${window.location.origin}/receipt/${sale.publicToken}` : '';
  const smsTotal = money.format(sale.total).replace(/[\u00a0\u202f]/g, ' ');
  const smsMessage = receiptUrl ? `${firstName ? `Hello, ${firstName}` : 'Hello,'}\nInv. Total : ${smsTotal}\n${receiptUrl}\nThank you for shopping with ${shop.name}.` : '';
  const sendSms = () => {
    if (!smsMessage) return;
    setNote('Opening your Messages app. Tap Send to deliver the receipt link.');
    window.location.href = smsLink(customer, smsMessage);
  };
  const copyMessage = async () => {
    if (!smsMessage) return;
    try {
      await navigator.clipboard.writeText(smsMessage);
      setCopied(true);
      setNote('Receipt message copied. Paste it into a message to the customer.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this receipt message and send it to the customer', smsMessage);
      setNote('Receipt message is ready to copy.');
    }
  };
  return <>
    <Backdrop onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <Dialog className="flex max-h-[calc(100dvh-32px)] w-[min(400px,100%)] flex-col gap-3 overflow-hidden !rounded-2xl p-[18px] shadow-[0_24px_70px_rgba(0,0,0,.28)]" role="dialog" aria-label={heading}>
        <div className="flex shrink-0 items-start justify-between gap-2.5">
          <div className="flex flex-col items-start gap-0.5">{primary && <CheckCircle weight="fill" className="mb-1 size-[34px] text-[#1f9d55]" />}<b className="text-[16px] font-bold">{heading}</b>{subheading && <small className="text-[11.5px] text-muted">{subheading}</small>}</div>
          {!primary && <button className={iconBtn} onClick={onClose} aria-label="Close"><X /></button>}
        </div>
        <div className="min-h-0 overflow-auto rounded-xl bg-[#ece9e7] p-4"><div>{body}</div></div>
        {extra}
        {customer && !slip && <>
          <button type="button" onClick={sendSms} disabled={!receiptUrl} className={cx(btnSecondary, 'h-11 w-full shrink-0')}><ChatText size={18} /> {receiptUrl ? 'Send receipt link by SMS' : 'Receipt link not available'}</button>
          {receiptUrl && <div className="-mt-1 flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] leading-[16px] text-muted">
            <button type="button" onClick={copyMessage} className="inline-flex items-center gap-1 underline underline-offset-2 transition hover:text-ink">{copied ? <Check size={12} /> : <Copy size={12} />}{copied ? 'Message copied' : 'Copy message'}</button>
            <a href={receiptUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 transition hover:text-ink">Preview receipt page</a>
          </div>}
          {note && <p className="-mt-1 shrink-0 text-center text-[11px] leading-[16px] text-muted" role="status">{note}</p>}
        </>}
        <div className="grid shrink-0 grid-cols-2 gap-2 [&>button]:h-11">
          <button className={btnSecondary} onClick={() => window.print()}><Printer /> Print receipt</button>
          {primary ? <button className={btnPrimary} onClick={primary.onClick}>{primary.icon}{primary.label}</button> : <button className={btnPrimary} onClick={onClose}>Close</button>}
        </div>
      </Dialog>
    </Backdrop>
    {createPortal(<div className="hidden print:block">{body}</div>, document.body)}
  </>;
}
