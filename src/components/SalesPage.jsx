import React, { useEffect, useMemo, useState } from 'react';
import { ArrowCounterClockwise, CreditCard, DownloadSimple, Eye, FunnelSimple, Money, Receipt, ShoppingCart, Tag } from '@phosphor-icons/react';
import DataTable, { CellCopy, Empty, Panel, Td, Tr } from './DataTable';
import { Page, PageHeader } from './Page';
import { Segmented, StatCard, StatGrid } from './Cards';
import { FilterSelect, Pagination, ResetButton, SearchBox, Toolbar } from './TableToolbar';
import { btnSecondary, cx, iconAction } from '../ui';
import DatePicker from './DatePicker';
import ReceiptDialog from './ReceiptDialog';
import { api } from '../api';
import { money } from '../utils/money';
import { dayKey, netTotal, netUnits } from '../utils/sales';
import RefundDialog from './RefundDialog';
import { RefundSlip } from './ReceiptDialog';

const PRESETS = ['Today', 'Yesterday', 'Last 7 days', 'Last 30 days', 'This month', 'Custom range'];
const daysAgo = offset => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset); };

function rangeFor(preset, custom) {
  const today = dayKey(new Date());
  if (preset === 'Today') return { from: today, to: today };
  if (preset === 'Yesterday') return { from: dayKey(daysAgo(1)), to: dayKey(daysAgo(1)) };
  if (preset === 'Last 7 days') return { from: dayKey(daysAgo(6)), to: today };
  if (preset === 'Last 30 days') return { from: dayKey(daysAgo(29)), to: today };
  if (preset === 'This month') { const now = new Date(); return { from: dayKey(new Date(now.getFullYear(), now.getMonth(), 1)), to: today }; }
  return custom;
}

const itemLabel = item => item.label ? `${item.name} · ${item.label}` : item.name;
const unitsOf = netUnits;
const canStillRefund = sale => sale.items.some(item => item.qty - (item.returned || 0) > 0);
const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0);

function downloadCsv(filename, rows) {
  const escape = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const blob = new Blob(['﻿' + rows.map(row => row.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function SalesPage({ onNotice, canRefund = false, onChanged }) {
  const [preset, setPreset] = useState('Last 7 days');
  const [custom, setCustom] = useState({ from: dayKey(daysAgo(6)), to: dayKey(new Date()) });
  const [method, setMethod] = useState('All payments');
  const [search, setSearch] = useState('');
  const [view, setView] = useState('orders');
  const [sales, setSales] = useState([]);
  const [state, setState] = useState('loading');
  const [selected, setSelected] = useState(null);
  const [refunding, setRefunding] = useState(null);
  const [slip, setSlip] = useState(null);
  const [reload, setReload] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const range = rangeFor(preset, custom);

  useEffect(() => {
    if (!range.from || !range.to || range.from > range.to) return;
    let current = true;
    setState('loading');
    api.sales.list(range).then(data => { if (current) { setSales(data); setState('ready'); } }, error => { if (current) { setState('error'); onNotice(error.message); } });
    return () => { current = false; };
  }, [range.from, range.to, reload]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase().replace('#dm-', '');
    return sales
      .filter(sale => (method === 'All payments' || sale.method === method)
        && (!needle || `${sale.id} ${sale.customerName || ''} ${sale.customer || ''} ${sale.cashier || ''} ${sale.items.map(item => `${item.name} ${item.label} ${item.code} ${item.imei || ''}`).join(' ')}`.toLowerCase().includes(needle)))
      .sort((a, b) => b.time.localeCompare(a.time));
  }, [sales, method, search]);

  const revenue = sum(filtered, netTotal);
  const refunds = sum(filtered, sale => sale.refunded || 0);
  const discounts = sum(filtered, sale => sale.discount);
  const units = sum(filtered, unitsOf);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const daily = useMemo(() => {
    const map = new Map();
    filtered.forEach(sale => {
      const key = dayKey(new Date(sale.time));
      const row = map.get(key) || { key, orders: 0, units: 0, discount: 0, cash: 0, card: 0, refunds: 0, revenue: 0 };
      row.orders += 1; row.units += unitsOf(sale); row.discount += sale.discount; row.cash += sale.cash; row.card += sale.card; row.refunds += sale.refunded || 0; row.revenue += netTotal(sale);
      map.set(key, row);
    });
    return [...map.values()].sort((a, b) => b.key.localeCompare(a.key));
  }, [filtered]);

  const exportCsv = () => {
    if (!filtered.length) { onNotice('Nothing to export for this selection'); return; }
    if (view === 'daily') {
      downloadCsv(`daily-sales-${range.from}-to-${range.to}.csv`, [['Date', 'Orders', 'Items sold', 'Discounts', 'Cash', 'Card', 'Refunds', 'Net revenue'], ...daily.map(row => [row.key, row.orders, row.units, row.discount, row.cash, row.card, row.refunds, row.revenue])]);
    } else {
      downloadCsv(`sales-${range.from}-to-${range.to}.csv`, [['Order', 'Date', 'Time', 'Customer', 'Phone', 'Cashier', 'Items', 'Payment', 'Subtotal', 'Discount', 'Total', 'Refunded', 'Net'],
        ...filtered.map(sale => { const time = new Date(sale.time); const name = sale.customerName || ''; const phone = sale.customer || ''; return [`DM-${sale.id}`, dayKey(time), time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), name || phone, name ? phone : '', sale.cashier || '', sale.items.map(item => `${item.qty} x ${itemLabel(item)}`).join('; '), sale.method, sale.subtotal, sale.discount, sale.total, sale.refunded || 0, netTotal(sale)]; })]);
    }
    onNotice('Report downloaded');
  };

  const reset = () => { setSearch(''); setMethod('All payments'); setPreset('Last 7 days'); setPage(1); };
  const filtersActive = search || method !== 'All payments' || preset !== 'Last 7 days';
  const methodIcon = { Card: <CreditCard />, Cash: <Money />, Split: <Receipt /> };
  const invalidRange = preset === 'Custom range' && (!range.from || !range.to || range.from > range.to);

  const PAY = { Card: 'bg-[#ececec] text-ink', Cash: 'bg-[#fff0c8] text-gold-dark', Split: 'bg-[#dce9ff] text-[#174978]' };
  const noData = <Empty icon={<Receipt size={28} />} title="No sales found" text="Try another date range or clear the filters." />;
  return <Page className="!gap-4">
    <PageHeader eyebrow="Reports" title="Sales & reports" text="Every completed sale is recorded here. Review orders, reprint receipts and export reports.">
      <button className={btnSecondary} onClick={exportCsv} aria-label="Export CSV" title="Export CSV"><DownloadSimple weight="bold" /> <span className="max-[720px]:hidden">Export CSV</span></button>
    </PageHeader>

    <StatGrid aria-label="Sales summary">
      <StatCard valueClass="text-[19px]" label="Revenue" value={money.format(revenue)} note={refunds > 0 ? `After ${money.format(refunds)} refunded` : range.from === range.to ? range.from : `${range.from} to ${range.to}`} icon={<Money />} />
      <StatCard valueClass="text-[19px]" label="Orders" value={filtered.length} note={`Avg ${money.format(filtered.length ? revenue / filtered.length : 0)}`} icon={<ShoppingCart />} />
      <StatCard valueClass="text-[19px]" label="Items sold" value={units} note={refunds > 0 ? "After returns" : "Across all orders"} icon={<Receipt />} />
      <StatCard valueClass="text-[19px]" label="Discounts given" value={money.format(discounts)} note={`${filtered.filter(sale => sale.discount > 0).length} discounted orders`} icon={<Tag />} />
    </StatGrid>

    <Panel>
      <div className="flex items-center justify-between gap-5 px-5 pb-3.5 pt-5">
        <Segmented wide label="Report view" value={view} onChange={setView} options={[{ value: 'orders', label: 'Orders' }, { value: 'daily', label: 'Daily summary' }]} />
        <span className="rounded-full border border-line bg-soft px-2.5 py-[3px] text-[11px] font-normal">{view === 'orders' ? `${filtered.length} orders` : `${daily.length} days`}</span>
      </div>

      <Toolbar>
        <SearchBox value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} onClear={() => setSearch('')} placeholder="Search order no, customer, product or IMEI" />
        <FilterSelect icon={<FunnelSimple />} value={preset} onChange={event => { setPreset(event.target.value); setPage(1); }} aria-label="Date range">{PRESETS.map(item => <option key={item}>{item}</option>)}</FilterSelect>
        {preset === 'Custom range' && <div className="inline-flex items-center gap-2 text-[11px] text-muted"><DatePicker className="w-40" value={custom.from} max={custom.to || undefined} onChange={event => setCustom(current => ({ ...current, from: event.target.value }))} ariaLabel="From date" placeholder="From" /><span>to</span><DatePicker className="w-40" value={custom.to} min={custom.from || undefined} onChange={event => setCustom(current => ({ ...current, to: event.target.value }))} ariaLabel="To date" placeholder="To" /></div>}
        <FilterSelect value={method} onChange={event => { setMethod(event.target.value); setPage(1); }} aria-label="Payment method"><option>All payments</option><option>Card</option><option>Cash</option><option>Split</option></FilterSelect>
        {filtersActive && <ResetButton onClick={reset} />}
      </Toolbar>

      {invalidRange ? <Empty icon={<Receipt size={28} />} title="Choose a valid date range" text="The start date must be on or before the end date." />
      : state === 'loading' ? <Empty icon={<span className="inline-block size-7 animate-spin-slow rounded-full border-[3px] border-[#e4e0de] border-t-ink" aria-hidden="true" />} title="" text="Loading sales…" />
      : state === 'error' ? <Empty title="Could not load sales" text="Check that the API server is running and change the date range to retry." />
      : view === 'orders' ? <DataTable label="Sales orders" minWidth={1000} cards={visible.length ? <ul className="flex flex-col border-t border-ink/[.08]">{visible.map(sale => { const time = new Date(sale.time); const first = sale.items[0]; return <li key={sale.id} className="flex items-center gap-2.5 border-b border-ink/[.07] px-3.5 py-2.5 last:border-b-0">
          <button type="button" onClick={() => setSelected(sale)} className="flex min-w-0 flex-1 flex-col text-left" aria-label={`View receipt #DM-${sale.id}`}>
            <b className="text-[12px] font-medium leading-[17px]">#DM-{sale.id} <span className="font-normal text-muted">· {sale.customerName || sale.customer || 'Walk-in'}</span></b>
            <small className="truncate text-[11px] leading-[15px] text-muted">{first ? itemLabel(first) : '—'}{sale.items.length > 1 ? ` +${sale.items.length - 1} more` : ''}</small>
            <small className="text-[10px] leading-[14px] text-[#8b8887]">{time.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}, {time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · {unitsOf(sale)} {unitsOf(sale) === 1 ? 'item' : 'items'}</small>
          </button>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <b className="text-[12px] font-medium tabular-nums">{money.format(sale.total)}</b>
            {sale.refunded > 0 && <small className="text-[10px] leading-3 text-[#9b3a12]">-{money.format(sale.refunded)} refunded</small>}
            <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase [&_svg]:size-3', PAY[sale.method])}>{methodIcon[sale.method]}{sale.method}</span>
          </span>
          <button className={cx(iconAction, '!size-7')} onClick={() => setSelected(sale)} aria-label={`View receipt #DM-${sale.id}`} title="View receipt"><Eye /></button>
        </li>; })}</ul> : null} columns={[{ key: 'order', label: 'Order' }, { key: 'time', label: 'Date & time' }, { key: 'customer', label: 'Customer' }, { key: 'items', label: 'Items' }, { key: 'payment', label: 'Payment' }, { key: 'cashier', label: 'Cashier' }, { key: 'discount', label: 'Discount', align: 'right' }, { key: 'total', label: 'Total', align: 'right' }, { key: 'actions', label: '', align: 'right', width: 60 }]}
        footer={<Pagination sizes={[10, 25, 50]} total={filtered.length} page={currentPage} pageCount={pageCount} pageSize={pageSize} onPage={setPage} onPageSize={size => { setPageSize(size); setPage(1); }} />}
        empty={visible.length === 0 ? noData : null}>
        {visible.map(sale => { const time = new Date(sale.time); const first = sale.items[0]; return <Tr key={sale.id}>
          <Td><b className="whitespace-nowrap text-[12px] font-normal">#DM-{sale.id}</b></Td>
          <Td><CellCopy title={time.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} sub={time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} /></Td>
          <Td>{sale.customerName || sale.customer ? <CellCopy title={sale.customerName || sale.customer} sub={sale.customerName && sale.customer ? sale.customer : ''} /> : <span className="text-[12px] text-muted">Walk-in</span>}</Td>
          <Td><CellCopy title={first ? itemLabel(first) : '—'} sub={`${unitsOf(sale)} ${unitsOf(sale) === 1 ? 'item' : 'items'}${sale.items.length > 1 ? ` · +${sale.items.length - 1} more line${sale.items.length > 2 ? 's' : ''}` : ''}`} /></Td>
          <Td><span className={cx('inline-flex items-center gap-[5px] rounded-full px-2.5 py-1 text-[11px] font-bold [&_svg]:size-[13px]', PAY[sale.method])}>{methodIcon[sale.method]}{sale.method}</span></Td>
          <Td>{sale.cashier || '—'}</Td>
          <Td right>{sale.discount > 0 ? `−${money.format(sale.discount)}` : '—'}</Td>
          <Td right><b className="font-normal">{money.format(sale.total)}</b>{sale.refunded > 0 && <small className="block text-[11px] leading-4 text-[#9b3a12]">-{money.format(sale.refunded)} refunded</small>}</Td>
          <Td right><button className={iconAction} onClick={() => setSelected(sale)} aria-label={`View receipt #DM-${sale.id}`} title="View receipt"><Eye /></button></Td>
        </Tr>; })}
      </DataTable>
      : <DataTable label="Daily sales summary" minWidth={920} columns={[{ key: 'date', label: 'Date' }, { key: 'orders', label: 'Orders', align: 'right' }, { key: 'units', label: 'Items sold', align: 'right' }, { key: 'discount', label: 'Discounts', align: 'right' }, { key: 'refunds', label: 'Refunds', align: 'right' }, { key: 'cash', label: 'Cash', align: 'right' }, { key: 'card', label: 'Card', align: 'right' }, { key: 'revenue', label: 'Revenue', align: 'right' }]}
        empty={daily.length === 0 ? noData : null}>
        {daily.map(row => <Tr key={row.key}><Td><b className="font-normal">{new Date(`${row.key}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</b></Td><Td right>{row.orders}</Td><Td right>{row.units}</Td><Td right>{row.discount ? money.format(row.discount) : '—'}</Td><Td right>{row.refunds ? `-${money.format(row.refunds)}` : '—'}</Td><Td right>{money.format(row.cash)}</Td><Td right>{money.format(row.card)}</Td><Td right><b className="font-normal">{money.format(row.revenue)}</b></Td></Tr>)}
        {daily.length > 0 && <Tr total><Td><b>Total</b></Td><Td right>{filtered.length}</Td><Td right>{units}</Td><Td right>{money.format(discounts)}</Td><Td right>{refunds ? `-${money.format(refunds)}` : '—'}</Td><Td right>{money.format(sum(filtered, sale => sale.cash))}</Td><Td right>{money.format(sum(filtered, sale => sale.card))}</Td><Td right><b>{money.format(revenue)}</b></Td></Tr>}
      </DataTable>}
    </Panel>

    {selected && !refunding && !slip && <ReceiptDialog sale={selected} heading={`Receipt #DM-${selected.id}`} subheading="Reprint or review this sale" onClose={() => setSelected(null)}
      extra={(canRefund && canStillRefund(selected)) || selected.refunds?.length ? <div className="flex flex-wrap gap-2">
        {canRefund && canStillRefund(selected) && <button className={btnSecondary} onClick={() => setRefunding(selected)}><ArrowCounterClockwise /> Refund items</button>}
        {selected.refunds?.map(refund => <button key={refund.number} className={btnSecondary} onClick={() => setSlip({ sale: selected, refund })}>Refund slip #RF-{refund.number}</button>)}
      </div> : null} />}
    {refunding && <RefundDialog sale={refunding} onClose={() => setRefunding(null)} onDone={async result => {
      const sale = refunding;
      setRefunding(null); setSelected(null);
      setSlip({ sale, refund: result });
      onNotice(`Refunded ${money.format(result.amount)} on #DM-${sale.id}`);
      setReload(count => count + 1); onChanged?.();
    }} />}
    {slip && <ReceiptDialog sale={slip.sale} slip={<RefundSlip sale={slip.sale} refund={slip.refund} />} heading={`Refund #RF-${slip.refund.number}`} subheading={`Sale #DM-${slip.sale.id}`} onClose={() => setSlip(null)} />}
  </Page>;
}
