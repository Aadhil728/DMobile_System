import React, { useEffect, useState } from 'react';
import { ArrowLeft, Printer } from '@phosphor-icons/react';
import { api } from '../api';
import { Receipt } from '../components/ReceiptDialog';
import { ShopProvider } from '../utils/shop';
import { sBtnDark, sBtnLight } from './parts';

/** Public receipt page (/receipt/<token>): opens from a customer's SMS link without logging in. */
export default function PublicReceipt({ token }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let active = true;
    setState({ loading: true });
    api.public.receipt(token).then(data => {
      if (!active) return;
      setState({ data });
      document.title = `Receipt #DM-${data.sale.id} · ${data.shop.name}`;
    }, error => { if (active) setState({ error }); });
    return () => { active = false; };
  }, [token]);
  const { loading, error, data } = state;
  return <div className="store-root flex min-h-dvh flex-col bg-soft font-sans text-[14px] font-normal leading-5 text-ink">
    <header className="print:hidden">
      <div className="mx-auto flex w-full max-w-[720px] items-center justify-between gap-3 px-4 py-4 min-[720px]:px-6 min-[720px]:py-6">
        <a href="/" className="flex items-center gap-2.5">
          <img src={data?.shop.logo || '/logo.jpeg'} alt="" className="size-9 rounded-lg object-contain" />
          <span className="flex flex-col leading-tight">
            <span className="text-[14px]">{data?.shop.name || 'DMobile'}</span>
            <span className="text-[12px] text-muted">Receipt</span>
          </span>
        </a>
        {data && <button type="button" onClick={() => window.print()} className={sBtnDark}><Printer size={16} /> Print / Save PDF</button>}
      </div>
    </header>
    <main className="flex flex-1 items-start justify-center px-4 pb-8 pt-2 min-[720px]:px-6 min-[720px]:pb-12 print:p-0">
      {loading && <div className="grid w-full place-items-center py-16 text-center text-[13px] text-muted">Loading receipt…</div>}
      {error && <div className="flex w-full max-w-[420px] flex-col items-center gap-3 rounded-2xl border border-line bg-white px-6 py-10 text-center">
        <p className="text-[18px] leading-tight">Receipt not found</p>
        <p className="text-[13px] leading-5 text-muted">This receipt link is invalid or the sale is no longer available.</p>
        <a href="/shop" className={sBtnLight}><ArrowLeft size={16} /> Back to shop</a>
      </div>}
      {data && <ShopProvider value={data.shop}>
        <div className="flex w-full flex-col items-center gap-4">
          <Receipt sale={data.sale} />
          <p className="text-center text-[12px] text-muted">This link shows the latest receipt details, including any refunds.</p>
          <div className="flex flex-wrap items-center justify-center gap-3 print:hidden">
            <a href="/shop" className={sBtnLight}><ArrowLeft size={16} /> Continue shopping</a>
          </div>
        </div>
      </ShopProvider>}
    </main>
  </div>;
}
