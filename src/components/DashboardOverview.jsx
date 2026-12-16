import { useStockLimit } from '../utils/stockLimit';
import React, { useMemo, useState } from 'react';
import {
  ArrowRight, Barcode, CreditCard, Money, Package, Plus, Receipt, ShoppingCart, Wrench,
} from '@phosphor-icons/react';
import { AreaChart, Donut, compact } from './charts';
import { ActivityList, Bar, Card, CardHead, Delta, LegendList, LinkButton, MethodIcon, Segmented, StatCard, StatGrid } from './Cards';
import { Page, PageHeader } from './Page';
import { btnPrimary, cx } from '../ui';
import Thumb, { isAccessory } from './Thumb';
import { money } from '../utils/money';
import { dayKey } from '../utils/sales';

const RANGES = [{ label: '7D', days: 7 }, { label: '14D', days: 14 }, { label: '30D', days: 30 }];
const METHOD_COLORS = { Card: '#111315', Cash: '#ca8a04', Split: '#3b6fb6' };
const STATUS_COLORS = { Received: '#8a76c9', Diagnosing: '#3b6fb6', 'Awaiting parts': '#d9a21b', 'In repair': '#e8833a', 'Ready for pickup': '#1f9d55', Completed: '#4fbf7d', Collected: '#b9b5b3' };
const itemCount = sale => sale.items.reduce((total, item) => total + item.qty, 0);
const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0);

export default function DashboardOverview({ products, repairs, sales, userName, onNavigate }) {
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
  const methodIcon = { Card: <CreditCard />, Cash: <Money />, Split: <Receipt /> };

  const grid = 'grid gap-4 max-[900px]:grid-cols-1';
  const emptyNote = 'text-[12px] text-muted';
  return <Page className="!gap-4">
    <PageHeader eyebrow={now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} title="Business overview" text={`${greeting}, ${userName}. Here is how the store is performing.`}>
      <button className={btnPrimary} onClick={() => onNavigate('pos')}><ShoppingCart weight="bold" /> Open POS register</button>
    </PageHeader>

    <StatGrid aria-label="Key metrics">
      <StatCard label="Today's sales" value={money.format(todayRevenue)} note="vs yesterday" icon={<Receipt />} delta={<Delta current={todayRevenue} previous={yesterdayRevenue} />} />
      <StatCard label="Orders today" value={todaySales.length} note={`Avg ${compact(avgOrder)} per order`} icon={<ShoppingCart />} delta={<Delta current={avgOrder} previous={yesterdayAvg} />} />
      <StatCard label="Inventory value" value={money.format(stockValue)} note={`${units} units in stock`} icon={<Barcode />} />
      <StatCard label="Open repairs" value={openRepairs.length} note={readyRepairs ? `${readyRepairs} ready for pickup` : 'None ready yet'} icon={<Wrench />} warn={Boolean(overdue)} delta={overdue ? <span className="inline-flex items-center whitespace-nowrap rounded-full bg-[#ffe1d6] px-2 py-[3px] text-[10.5px] font-bold text-[#9b3a12]">{overdue} overdue</span> : null} />
    </StatGrid>

    <section className={cx(grid, 'grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]')}>
      <Card>
        <CardHead title="Sales trend" text={`${money.format(rangeRevenue)} over the last ${rangeDays} days`}>
          <div className="flex items-center gap-2.5">
            <Delta current={rangeRevenue} previous={previousRevenue} />
            <Segmented label="Date range" value={rangeDays} onChange={setRangeDays} options={RANGES.map(range => ({ value: range.days, label: range.label }))} />
          </div>
        </CardHead>
        <AreaChart data={chartData} compare={compareData} height={270} formatValue={value => money.format(value)} />
        <div className="flex gap-4 text-[11px] text-muted [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5 [&_i]:inline-block [&_i]:h-[3px] [&_i]:w-3.5 [&_i]:rounded-sm"><span><i style={{ background: '#ca8a04' }} />This period</span><span><i style={{ background: 'repeating-linear-gradient(90deg,#b9b5b3 0 4px,transparent 4px 8px)' }} />Previous {rangeDays} days</span></div>
      </Card>

      <Card>
        <CardHead title="Payment methods" text={`Share of revenue · ${rangeDays} days`} />
        <div className="flex flex-1 flex-wrap items-center justify-center gap-[22px]">
          <Donut segments={methods}><small>Total</small><b>{compact(methodTotal)}</b></Donut>
          <LegendList items={methods.map(item => ({ label: item.label, color: item.color, value: `${methodTotal ? Math.round(item.value / methodTotal * 100) : 0}%` }))} />
        </div>
      </Card>
    </section>

    <section className={cx(grid, 'grid-cols-3 max-[1180px]:grid-cols-2')}>
      <Card>
        <CardHead title="Top products" text={`By revenue · ${rangeDays} days`} />
        <ol className="flex flex-col gap-3.5">
          {topProducts.map((item, index) => {
            const product = products.find(entry => entry.id === item.id);
            return <li key={item.id} className="flex items-center gap-3">
              <Thumb size={34} src={product?.imageUrl} name={item.name} accessory={product ? isAccessory(product) : false} />
              <div className="flex min-w-0 flex-1 flex-col gap-[5px]">
                <span className="flex justify-between gap-2.5 text-[12px]"><b className="truncate font-normal">{index + 1}. {item.name}</b><em className="whitespace-nowrap text-[11px] font-medium not-italic text-[#555]">{money.format(item.revenue)}</em></span>
                <Bar width={`${item.revenue / topMax * 100}%`} color="var(--color-gold)" />
                <small className="text-[10.5px] text-muted">{item.qty} sold</small>
              </div>
            </li>;
          })}
          {!topProducts.length && <li className={emptyNote}>No sales in this period.</li>}
        </ol>
      </Card>

      <Card>
        <CardHead title="Repair pipeline" text={`${repairs.length} tickets by status`}><LinkButton onClick={() => onNavigate('repairs')}>View <ArrowRight /></LinkButton></CardHead>
        <ul className="flex flex-col gap-[13px]">
          {repairStatus.map(item => <li key={item.status} className="grid grid-cols-[110px_1fr_22px] items-center gap-2.5 text-[12px]">
            <span className="text-[#555]">{item.status}</span>
            <Bar width={`${item.count / repairMax * 100}%`} color={STATUS_COLORS[item.status]} />
            <b className="text-right font-normal">{item.count}</b>
          </li>)}
        </ul>
      </Card>

      <Card>
        <CardHead title="Stock health" text={`${skus.length} variants · ${products.length} products`}><LinkButton onClick={() => onNavigate('products')}>Manage <ArrowRight /></LinkButton></CardHead>
        <div className="flex flex-1 flex-wrap items-center justify-center gap-[22px]">
          <Donut size={128} thickness={18} centerClass="[&_b]:text-[19px]" segments={[{ label: 'Healthy', value: healthy, color: '#1f9d55' }, { label: 'Low', value: lowStock.length, color: '#e8833a' }, { label: 'Out', value: outOfStock.length, color: '#ba1a1a' }]}><b>{skus.length ? Math.round(healthy / skus.length * 100) : 0}%</b><small>healthy</small></Donut>
          <LegendList items={[{ label: 'Healthy', color: '#1f9d55', value: healthy }, { label: 'Low stock', color: '#e8833a', value: lowStock.length }, { label: 'Out of stock', color: '#ba1a1a', value: outOfStock.length }]} />
        </div>
      </Card>
    </section>

    <section className={cx(grid, 'grid-cols-2')}>
      <Card>
        <CardHead title="Recent sales" text="Latest completed orders" />
        <ActivityList>
          {recent.map(sale => <li key={`${sale.id}-${sale.time}`}>
            <MethodIcon method={sale.method}>{methodIcon[sale.method]}</MethodIcon>
            <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[12px] font-normal">Order #DM-{sale.id}</b><small className="text-[11px] text-muted">{itemCount(sale)} {itemCount(sale) === 1 ? 'item' : 'items'} · {sale.method} · {new Date(sale.time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span>
            <strong className="whitespace-nowrap text-[12px] font-normal">{money.format(sale.total)}</strong>
          </li>)}
        </ActivityList>
      </Card>

      <Card>
        <CardHead title="Needs attention" text="Low and out-of-stock items" />
        <ActivityList>
          {[...outOfStock, ...lowStock].slice(0, 6).map(sku => <li key={sku.id}>
            <Thumb size={34} src={sku.imageUrl || sku.product.imageUrl} name={sku.title} accessory={isAccessory(sku.product)} />
            <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[12px] font-normal">{sku.title}</b><small className="text-[11px] text-muted">{sku.product.detail}</small></span>
            <em className={cx('whitespace-nowrap rounded-full px-[9px] py-1 text-[10.5px] font-bold not-italic', sku.stock === 0 ? 'bg-[#ffd9d4] text-[#8a1111]' : 'bg-[#ffdcc3] text-[#633000]')}>{sku.stock === 0 ? 'Out of stock' : `${sku.stock} left`}</em>
          </li>)}
          {!outOfStock.length && !lowStock.length && <li className="!justify-center gap-2 !py-6 text-[12px] text-[#0b6b2e]"><Package /> Every product is well stocked.</li>}
        </ActivityList>
      </Card>
    </section>
  </Page>;
}
