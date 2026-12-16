import { useStockLimit } from '../utils/stockLimit';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Barcode, Package, Receipt, ShoppingCart, SignOut, Wrench } from '@phosphor-icons/react';
import { compact } from './charts';
import { Page } from './Page';
import NotificationBell from './NotificationBell';
import Thumb, { isAccessory } from './Thumb';
import { cx } from '../ui';
import { money } from '../utils/money';
import { dayKey } from '../utils/sales';
import { useShop } from '../utils/shop';

const RANGES = [{ label: '7D', days: 7 }, { label: '14D', days: 14 }, { label: '30D', days: 30 }];
const METHOD_COLORS = { Card: '#1a1b1f', Cash: '#945800', Split: '#004e9f' };
const STATUS_COLORS = { Received: '#8a76c9', Diagnosing: '#3b6fb6', 'Awaiting parts': '#d9a21b', 'In repair': '#e8833a', 'Ready for pickup': '#1f9d55', Completed: '#4fbf7d', Collected: '#b9b5b3' };
const itemCount = sale => sale.items.reduce((total, item) => total + item.qty, 0);
const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0);

export default function DashboardOverview({ products, repairs, sales, user, onLogout, onNavigate }) {
  const userName = user?.name || '';
  const [rangeDays, setRangeDays] = useState(14);
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const daysAgo = offset => new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);

  const byDay = useMemo(() => {
    const map = new Map();
    sales.forEach(sale => { const key = dayKey(new Date(sale.time)); map.set(key, (map.get(key) || 0) + sale.total); });
    return map;
  }, [sales]);

  const series = (days, shift = 0) => Array.from({ length: days }, (_, index) => {
    const date = daysAgo(days - 1 - index + shift);
    return {
      label: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      full: date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
      value: byDay.get(dayKey(date)) || 0,
    };
  });

  const chartData = series(rangeDays);
  const compareData = series(rangeDays, rangeDays);
  const rangeStart = daysAgo(rangeDays - 1);
  const previousStart = daysAgo(rangeDays * 2 - 1);
  const rangeSales = sales.filter(sale => new Date(sale.time) >= rangeStart);
  const previousSales = sales.filter(sale => { const time = new Date(sale.time); return time < rangeStart && time >= previousStart; });
  const rangeRevenue = sum(rangeSales, sale => sale.total);
  const previousRevenue = sum(previousSales, sale => sale.total);

  const todaySales = sales.filter(sale => dayKey(new Date(sale.time)) === dayKey(now));
  const yesterdaySales = sales.filter(sale => dayKey(new Date(sale.time)) === dayKey(daysAgo(1)));
  const todayRevenue = sum(todaySales, sale => sale.total);
  const yesterdayRevenue = sum(yesterdaySales, sale => sale.total);
  const avgOrder = todaySales.length ? todayRevenue / todaySales.length : 0;
  const yesterdayAvg = yesterdaySales.length ? yesterdayRevenue / yesterdaySales.length : 0;

  const skus = products.flatMap(product => product.variants.map(variant => ({ ...variant, product, title: variant.label ? `${product.name} · ${variant.label}` : product.name })));
  const stockValue = sum(skus, sku => sku.price * sku.stock);
  const units = sum(skus, sku => sku.stock);
  const limit = useStockLimit();
  const lowStock = skus.filter(sku => sku.stock > 0 && sku.stock <= limit).sort((a, b) => a.stock - b.stock);
  const outOfStock = skus.filter(sku => sku.stock === 0);
  const healthy = skus.length - lowStock.length - outOfStock.length;

  const openRepairs = repairs.filter(repair => !['Completed', 'Collected'].includes(repair.status));
  const readyRepairs = repairs.filter(repair => repair.status === 'Ready for pickup').length;
  const repairStatus = Object.keys(STATUS_COLORS).map(status => ({ status, count: repairs.filter(repair => repair.status === status).length })).filter(item => item.count);
  const repairMax = Math.max(1, ...repairStatus.map(item => item.count));
  const overdue = openRepairs.filter(repair => repair.due < dayKey(now)).length;

  const methods = ['Card', 'Cash', 'Split'].map(method => ({ label: method, value: sum(rangeSales.filter(sale => sale.method === method), sale => sale.total), color: METHOD_COLORS[method] }));
  const methodTotal = sum(methods, item => item.value);

  const topProducts = useMemo(() => {
    const totals = new Map();
    rangeSales.forEach(sale => sale.items.forEach(item => {
      const entry = totals.get(item.id) || { id: item.id, name: item.name, qty: 0, revenue: 0 };
      entry.qty += item.qty;
      entry.revenue += item.price * item.qty;
      totals.set(item.id, entry);
    }));
    return [...totals.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [sales, rangeDays]);
  const topMax = Math.max(1, ...topProducts.map(item => item.revenue));

  const recent = [...sales].sort((a, b) => b.time.localeCompare(a.time)).slice(0, 6);

  const roleName = { admin: 'Store administrator', manager: 'Manager', cashier: 'Cashier', technician: 'Technician' }[user?.role] || user?.role || '';
  const card = 'rounded-[16px] border border-ios-line/30 bg-ios-card p-3 shadow-sm';
  const cardTitle = 'font-ios-head text-[16px] font-semibold leading-[22px] tracking-[-.1px] text-ios-text';
  const cardSub = 'text-[13px] leading-[18px] text-ios-sub';
  const kicker = 'text-[12px] font-semibold uppercase leading-4 tracking-[.05em] text-ios-sub';
  const rangeLabel = `${rangeDays} days`;
  const renderMethodDelta = (current, previous) => {
    const isNew = !previous;
    const change = isNew ? 0 : Math.round((current - previous) / previous * 100);
    return <span role="status" className={cx('inline-flex items-center rounded-full px-1.5 py-0.5 text-[12px] font-semibold leading-4', isNew || change === 0 ? 'bg-ios-chip text-ios-sub' : change > 0 ? 'bg-ios-ok/10 text-ios-ok' : 'bg-ios-bad/10 text-ios-bad')}>{isNew ? 'New' : `${change > 0 ? '+' : ''}${change}%`}</span>;
  };

  return <Page className="!gap-2 !bg-ios-surface font-ios-body !px-4 !pt-0 min-[721px]:!px-8">
    <AppHeader user={user} roleName={roleName} onLogout={onLogout} />
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-2 pb-6">
      <header className="flex flex-col gap-1 pb-1 pt-1">
        <p className="text-[12px] font-semibold uppercase leading-4 tracking-[.08em] text-ios-amber">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="font-ios-head text-[28px] font-bold leading-[34px] tracking-[-.3px] text-ios-text min-[721px]:text-[34px] min-[721px]:leading-[40px]">Business overview</h1>
        <p className="text-[13px] leading-[18px] text-ios-sub">{greeting}, {userName}. Here is how the store is performing.</p>
      </header>

      <button type="button" onClick={() => onNavigate('pos')} className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] bg-ios-primary px-4 py-3 text-ios-card shadow-sm transition duration-150 hover:bg-ios-primary-hi active:scale-95 min-[721px]:w-fit min-[721px]:px-6">
        <ShoppingCart size={20} /><span className="text-[15px] font-semibold leading-5">Open POS register</span>
      </button>

      <section aria-label="Key store metrics" className="grid grid-cols-2 items-stretch gap-2 min-[900px]:grid-cols-4">
        {[
          { label: "TODAY'S SALES", value: money.format(todayRevenue), icon: <Receipt size={16} />, note: <span className="flex flex-wrap items-center gap-1">{renderMethodDelta(todayRevenue, yesterdayRevenue)}<span className={cardSub}>vs yesterday</span></span> },
          { label: 'ORDERS TODAY', value: todaySales.length, icon: <ShoppingCart size={16} />, note: <span className="flex flex-wrap items-center gap-1">{renderMethodDelta(avgOrder, yesterdayAvg)}<span className={cx(cardSub, 'tabular-nums')}>Avg {compact(avgOrder)}/order</span></span> },
          { label: 'INVENTORY', value: money.format(stockValue), icon: <Barcode size={16} />, note: <span className={cx(cardSub, 'tabular-nums')}>{units} units in stock</span> },
          { label: 'OPEN REPAIRS', value: openRepairs.length, icon: <Wrench size={16} />, note: <span className={cx(cardSub, overdue && '!text-ios-warn')}>{overdue ? `${overdue} overdue` : readyRepairs ? `${readyRepairs} ready for pickup` : 'None ready yet'}</span> },
        ].map(item => <article key={item.label} className={cx(card, 'flex h-full flex-col justify-between gap-1')}>
          <header className="flex items-center justify-between gap-1">
            <h2 className={kicker}>{item.label}</h2>
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-ios-chip text-ios-sub">{item.icon}</span>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-ios-head text-[18px] font-semibold leading-6 tracking-[-.15px] tabular-nums text-ios-text">{item.value}</p>
            {item.note}
          </div>
        </article>)}
      </section>

      <section className="grid gap-2 min-[900px]:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <article className={cx(card, 'flex flex-col gap-2')}>
          <header className="flex items-start justify-between gap-2">
            <div className="flex flex-col">
              <h2 className={cardTitle}>Sales trend</h2>
              <p className={cx(cardSub, 'tabular-nums')}>{money.format(rangeRevenue)} · {rangeLabel}</p>
            </div>
            <div role="tablist" aria-label="Sales trend period" className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-ios-chip p-1">
              {RANGES.map(range => <button key={range.days} role="tab" aria-selected={rangeDays === range.days} onClick={() => setRangeDays(range.days)}
                className={cx('rounded-md px-2 py-1 text-[12px] font-semibold leading-4 transition-colors duration-100', rangeDays === range.days ? 'bg-ios-card text-ios-text shadow-sm' : 'text-ios-sub hover:text-ios-text')}>{range.label}</button>)}
            </div>
          </header>
          <TrendChart data={chartData} compare={compareData} />
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className={cx('flex items-center gap-1', cardSub)}><i className="inline-block h-0.5 w-3 rounded-full bg-ios-amber" />This period</span>
              <span className={cx('flex items-center gap-1', cardSub)}><i className="inline-block w-3 border-t-2 border-dashed border-ios-line" />Previous {rangeLabel}</span>
            </div>
            {renderMethodDelta(rangeRevenue, previousRevenue)}
          </div>
        </article>

        <article className={cx(card, 'flex flex-col gap-2')}>
          <header className="flex items-baseline justify-between gap-2"><h2 className={cardTitle}>Payment methods</h2><p className={cardSub}>{rangeLabel}</p></header>
          <div className="flex flex-1 items-center justify-between gap-4">
            <Ring segments={methods} total={methodTotal} label="Total" center={compact(methodTotal)} />
            <ul className="flex flex-1 flex-col gap-1">
              {methods.map(item => <li key={item.label} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[13px] text-ios-text"><i className="inline-block size-2.5 rounded-[3px]" style={{ background: item.color }} />{item.label}</span>
                <span className={cx(cardSub, 'tabular-nums')}>{methodTotal ? Math.round(item.value / methodTotal * 100) : 0}%</span>
              </li>)}
            </ul>
          </div>
        </article>
      </section>

      <section className="grid items-stretch gap-2 min-[560px]:grid-cols-2 min-[1000px]:grid-cols-3">
        <article className={cx(card, 'flex h-full flex-col gap-2')}>
          <header className="flex flex-col"><h2 className={cardTitle}>Top products</h2><p className={cardSub}>{rangeLabel}</p></header>
          {topProducts.length ? <ol className="flex flex-col gap-2">
            {topProducts.map((item, index) => {
              const product = products.find(entry => entry.id === item.id);
              return <li key={item.id} className="flex items-center gap-2">
                <Thumb size={34} src={product?.imageUrl} name={item.name} accessory={product ? isAccessory(product) : false} />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex justify-between gap-2 text-[13px]"><b className="truncate font-normal text-ios-text">{index + 1}. {item.name}</b><em className="whitespace-nowrap text-[12px] not-italic text-ios-sub tabular-nums">{money.format(item.revenue)}</em></span>
                  <i className="block h-1.5 overflow-hidden rounded-full bg-ios-track"><b className="block h-full rounded-full bg-ios-amber" style={{ width: `${item.revenue / topMax * 100}%` }} /></i>
                </div>
              </li>;
            })}
          </ol> : <p className={cardSub}>No sales yet.</p>}
        </article>

        <article className={cx(card, 'flex h-full flex-col justify-between gap-2')}>
          <header className="flex flex-col"><h2 className={cardTitle}>Repair pipeline</h2><p className={cx(cardSub, 'tabular-nums')}>{repairs.length} {repairs.length === 1 ? 'ticket' : 'tickets'}</p></header>
          {repairStatus.length > 0 && <ul className="flex flex-col gap-1.5">
            {repairStatus.map(item => <li key={item.status} className="grid grid-cols-[96px_1fr_20px] items-center gap-2 text-[12px]">
              <span className="truncate text-ios-sub">{item.status}</span>
              <i className="block h-1.5 overflow-hidden rounded-full bg-ios-track"><b className="block h-full rounded-full" style={{ width: `${item.count / repairMax * 100}%`, background: STATUS_COLORS[item.status] }} /></i>
              <b className="text-right font-normal text-ios-text">{item.count}</b>
            </li>)}
          </ul>}
          <footer><button type="button" onClick={() => onNavigate('repairs')} className="inline-flex items-center gap-1 text-[12px] font-semibold text-ios-primary hover:underline">View <ArrowRight size={14} /></button></footer>
        </article>

        <article className={cx(card, 'flex h-full flex-col gap-2 min-[560px]:col-span-2 min-[1000px]:col-span-1')}>
          <header className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2"><h2 className={cardTitle}>Stock health</h2><p className={cx(cardSub, 'tabular-nums')}>{skus.length} variants · {products.length} products</p></div>
            <button type="button" onClick={() => onNavigate('products')} className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-ios-primary hover:underline">Manage <ArrowRight size={14} /></button>
          </header>
          <div className="flex items-center justify-between gap-4">
            <Ring segments={[{ label: 'Healthy', value: healthy, color: '#1c8742' }, { label: 'Low', value: lowStock.length, color: '#c26100' }, { label: 'Out', value: outOfStock.length, color: '#c62828' }]} total={skus.length} label="healthy" center={`${skus.length ? Math.round(healthy / skus.length * 100) : 0}%`} />
            <ul className="flex flex-1 flex-col gap-1">
              {[['Healthy', '#1c8742', healthy], ['Low stock', '#c26100', lowStock.length], ['Out of stock', '#c62828', outOfStock.length]].map(([label, color, count]) => <li key={label} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[13px] text-ios-text"><i className="inline-block size-2.5 rounded-[3px]" style={{ background: color }} />{label}</span>
                <span className={cx(cardSub, 'tabular-nums')}>{count}</span>
              </li>)}
            </ul>
          </div>
        </article>
      </section>

      <section className="grid gap-2 min-[900px]:grid-cols-2">
        <article className={cx(card, 'flex flex-col gap-2')}>
          <header className="flex items-center justify-between gap-2"><div><h2 className={cardTitle}>Recent sales</h2><p className={cardSub}>Latest completed orders</p></div><span className={cx(cardSub, 'tabular-nums')}>{sales.length} orders</span></header>
          {recent.length > 0 && <ul className="flex flex-col divide-y divide-ios-line/30">
            {recent.map(sale => <li key={`${sale.id}-${sale.time}`} className="flex items-center gap-2 py-2">
              <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[13px] font-normal text-ios-text">Order #DM-{sale.id}</b><small className="text-[12px] text-ios-sub">{itemCount(sale)} {itemCount(sale) === 1 ? 'item' : 'items'} · {sale.method}</small></span>
              <strong className="whitespace-nowrap text-[13px] font-normal tabular-nums text-ios-text">{money.format(sale.total)}</strong>
            </li>)}
          </ul>}
        </article>

        <article className={cx(card, 'flex flex-col gap-2')}>
          <header className="flex items-center justify-between gap-2">
            <div><h2 className={cardTitle}>Needs attention</h2>{!outOfStock.length && !lowStock.length && <p className="text-[13px] text-ios-ok">Every product is well stocked.</p>}{(outOfStock.length > 0 || lowStock.length > 0) && <p className={cardSub}>Low and out-of-stock items</p>}</div>
            {!outOfStock.length && !lowStock.length && <Package size={22} className="shrink-0 text-ios-ok" />}
          </header>
          {(outOfStock.length > 0 || lowStock.length > 0) && <ul className="flex flex-col divide-y divide-ios-line/30">
            {[...outOfStock, ...lowStock].slice(0, 6).map(sku => <li key={sku.id} className="flex items-center gap-2 py-2">
              <Thumb size={34} src={sku.imageUrl || sku.product.imageUrl} name={sku.title} accessory={isAccessory(sku.product)} />
              <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[13px] font-normal text-ios-text">{sku.title}</b><small className="truncate text-[12px] text-ios-sub">{sku.product.detail}</small></span>
              <em className={cx('whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-semibold uppercase not-italic', sku.stock === 0 ? 'bg-ios-bad/10 text-ios-bad' : 'bg-ios-warn/10 text-ios-warn')}>{sku.stock === 0 ? 'Out of stock' : `${sku.stock} left`}</em>
            </li>)}
          </ul>}
        </article>
      </section>
    </div>
  </Page>;
}

/** Top bar: shop logo (phones; the sidebar shows it on larger screens), notifications and the signed-in person's avatar. */
function AppHeader({ user, roleName, onLogout }) {
  const shop = useShop();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = event => { if (!ref.current?.contains(event.target)) setOpen(false); };
    const key = event => event.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  const initials = (user?.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <div className="sticky top-0 z-30 -mx-4 flex items-center justify-between gap-3 border-b border-ios-line/30 bg-ios-surface/85 px-4 py-2 backdrop-blur-xl max-[720px]:pt-[max(8px,env(safe-area-inset-top))] min-[721px]:-mx-8 min-[721px]:px-8">
    <a href="/admin/dashboard" className="flex min-w-0 items-center gap-2 min-[721px]:invisible" aria-label={`${shop.name} home`}>
      <img src={shop.logo} alt="" className="size-9 shrink-0 rounded-lg bg-white object-contain" />
      <span className="flex min-w-0 flex-col leading-none"><b className="truncate font-ios-head text-[16px] font-bold tracking-[-.1px] text-ios-text">{shop.name}</b>{shop.tagline && <small className="mt-0.5 truncate text-[11px] text-ios-sub">{shop.tagline}</small>}</span>
    </a>
    <div className="flex items-center gap-2">
      <NotificationBell buttonClass="!size-9 !border-ios-line/40 !bg-ios-card shadow-sm" />
      <div ref={ref} className="relative">
        <button type="button" onClick={() => setOpen(value => !value)} aria-label={`Account: ${user?.name || ''}`} aria-expanded={open} title={user?.name}
          className="grid size-9 place-items-center rounded-full bg-ios-primary text-[13px] font-semibold text-white shadow-sm transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ios-primary">{initials}</button>
        {open && <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-[230px] animate-pop rounded-[14px] border border-ios-line/40 bg-ios-card p-2 shadow-pop">
          <div className="flex items-center gap-2 border-b border-ios-line/30 px-2 pb-2.5 pt-1.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ios-primary text-[14px] font-semibold text-white">{initials}</span>
            <span className="flex min-w-0 flex-col"><b className="truncate text-[14px] font-semibold text-ios-text">{user?.name}</b><small className="truncate text-[12px] text-ios-sub">{roleName}</small></span>
          </div>
          <button type="button" onClick={() => { setOpen(false); onLogout?.(); }} className="mt-1 flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-[14px] text-ios-bad transition hover:bg-ios-bad/10"><SignOut size={18} /> Sign out</button>
        </div>}
      </div>
    </div>
  </div>;
}

/** Compact line chart: this period (solid) over the previous period (dashed). Draws at its real width so text stays the same size on any screen. */
function TrendChart({ data, compare }) {
  const box = useRef(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const element = box.current; if (!element) return undefined;
    const measure = () => setWidth(Math.max(260, Math.round(element.getBoundingClientRect().width)));
    measure();
    const observer = new ResizeObserver(measure); observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const height = width > 520 ? 150 : 96;
  const top = 12; const base = height - 24; const left = 30; const right = width - 8;
  const n = data.length;
  const max = Math.max(1, ...data.map(point => point.value), ...compare.map(point => point.value));
  const x = index => left + (n > 1 ? index * ((right - left) / (n - 1)) : (right - left) / 2);
  const y = value => base - (value / max) * (base - top);
  const path = list => list.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(point.value).toFixed(1)}`).join(' ');
  const ticks = [0, Math.round((n - 1) / 3), Math.round((n - 1) * 2 / 3), n - 1];
  const mid = (top + base) / 2;
  return <div ref={box} className="w-full"><svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible" role="img" aria-label="Sales trend chart">
    {[top, mid].map(line => <line key={line} x1={left} y1={line} x2={right} y2={line} stroke="#c1c6d5" strokeOpacity=".5" strokeDasharray="3 3" />)}
    <text x={left - 6} y={top + 4} textAnchor="end" fontSize="10" fill="#414753">{compact(max)}</text>
    <text x={left - 6} y={mid + 4} textAnchor="end" fontSize="10" fill="#414753">{compact(max / 2)}</text>
    <text x={left - 6} y={base + 4} textAnchor="end" fontSize="10" fill="#414753">0</text>
    <path d={path(compare)} fill="none" stroke="#c1c6d5" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" />
    <path d={path(data)} fill="none" stroke="#945800" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    {ticks.map((index, order) => <text key={`${index}-${order}`} x={x(index)} y={height - 6} textAnchor={order === 0 ? 'start' : order === ticks.length - 1 ? 'end' : 'middle'} fontSize="10" fill="#414753">{data[index]?.label}</text>)}
  </svg></div>;
}

/** Compact donut ring with a label in the middle. */
function Ring({ segments, total, label, center }) {
  const C = 2 * Math.PI * 38;
  let offset = 0;
  return <div className="relative flex size-20 shrink-0 items-center justify-center">
    <svg viewBox="0 0 100 100" className="size-full" role="img" aria-label={`${label} ${center}`}>
      <circle cx="50" cy="50" r="38" fill="none" stroke="#e3e2e7" strokeWidth="14" />
      {total > 0 && segments.filter(segment => segment.value > 0).map(segment => {
        const length = segment.value / total * C; const dash = <circle key={segment.label} cx="50" cy="50" r="38" fill="none" stroke={segment.color} strokeWidth="14" strokeDasharray={`${length} ${C - length}`} strokeDashoffset={-offset} transform="rotate(-90 50 50)" />;
        offset += length; return dash;
      })}
    </svg>
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center"><span className="text-[11px] leading-none text-ios-sub">{label}</span><span className="mt-0.5 font-ios-head text-[16px] font-semibold leading-5 tabular-nums text-ios-text">{center}</span></div>
  </div>;
}
