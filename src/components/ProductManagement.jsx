import { useStockLimit } from '../utils/stockLimit';
import React, { useMemo, useState } from 'react';
import { CaretRight, FunnelSimple, Package, PencilSimple, Plus, Storefront, Trash, Warning } from '@phosphor-icons/react';
import DataTable, { CellCopy, CellProduct, Empty, Panel, RowActions, StockPill, Td, Tr } from './DataTable';
import { Page, PageHeader, Kpi, KpiGrid } from './Page';
import { FilterSelect, Pagination, ResetButton, SearchBox, Toolbar } from './TableToolbar';
import Thumb, { isAccessory } from './Thumb';
import { money } from '../utils/money';
import { btnPrimary, cx, iconAction, iconActionDanger } from '../ui';

const stockState = (product, limit) => product.stock === 0 ? 'out' : (product.stock <= limit || product.variants.some(variant => variant.stock > 0 && variant.stock <= limit)) ? 'low' : 'in';
const units = count => `${count} ${count === 1 ? 'unit' : 'units'}`;

export default function ProductManagement({ products, onAdd, onEdit, onRemove }) {
  const limit = useStockLimit();
  const [search, setSearch] = useState('');
  const [type, setType] = useState('All types');
  const [stockFilter, setStockFilter] = useState('All stock');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [expanded, setExpanded] = useState(() => new Set());
  const toggle = id => setExpanded(current => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next; });
  const filtered = useMemo(() => products.filter(product => {
    const matchesSearch = `${product.name} ${product.detail} ${product.brand || ''} ${product.codes.join(' ')} ${product.variants.map(variant => variant.label).join(' ')}`.toLowerCase().includes(search.trim().toLowerCase());
    const matchesType = type === 'All types' || product.condition === type;
    const state = stockState(product, limit);
    const matchesStock = stockFilter === 'All stock' || (stockFilter === 'In stock' && state === 'in') || (stockFilter === 'Low stock' && state === 'low') || (stockFilter === 'Out of stock' && state === 'out');
    return matchesSearch && matchesType && matchesStock;
  }).sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'price-high' ? b.price - a.price : sort === 'price-low' ? a.price - b.price : sort === 'stock-low' ? a.stock - b.stock : String(b.createdAt).localeCompare(String(a.createdAt))), [products, limit, search, type, stockFilter, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const updateFilter = setter => event => { setter(event.target.value); setPage(1); };
  const remove = target => { if (window.confirm(`Remove ${target.name} from the catalogue?`)) onRemove(target); };
  const dirty = search || type !== 'All types' || stockFilter !== 'All stock' || sort !== 'newest';
  const reset = () => { setSearch(''); setType('All types'); setStockFilter('All stock'); setSort('newest'); setPage(1); };

  const rows = visible.flatMap(product => {
    const multi = product.variants.length > 1;
    const open = expanded.has(product.id);
    const out = [<Tr key={product.id} open={open}>
      <Td><CellProduct>
        {multi
          ? <button className="grid size-[22px] shrink-0 place-items-center rounded-md text-muted transition hover:bg-soft hover:text-ink" onClick={() => toggle(product.id)} aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} variants of ${product.name}`}><CaretRight weight="bold" className={cx('size-3 transition-transform', open && 'rotate-90')} /></button>
          : <span className="w-[22px] shrink-0" />}
        <Thumb src={product.imageUrl} name={product.name} accessory={isAccessory(product)} />
        <CellCopy title={product.name} sub={`${multi ? `${product.variants.length} variants · ` : product.variants[0]?.label ? `${product.variants[0].label} · ` : ''}${product.detail}`} />
      </CellProduct></Td>
      <Td>{product.code}</Td>
      <Td>{product.condition}</Td>
      <Td><StockPill low={stockState(product, limit) === 'low' || product.stock <= limit}>{units(product.stock)}</StockPill></Td>
      <Td right>{product.priceMax > product.price ? `From ${money.format(product.price)}` : money.format(product.price)}</Td>
      <Td right><RowActions>
        <button className={iconAction} onClick={() => onEdit(product)} aria-label={`Edit ${product.name}`} title="Edit"><PencilSimple /></button>
        <button className={iconActionDanger} onClick={() => remove(product)} aria-label={`Remove ${product.name}`} title="Remove"><Trash /></button>
      </RowActions></Td>
    </Tr>];
    if (multi && open) product.variants.forEach(variant => out.push(<Tr key={variant.id} nested>
      <Td><CellProduct><span className="w-[22px] shrink-0" /><Thumb size={30} src={variant.imageUrl || product.imageUrl} name={variant.label} accessory={isAccessory(product)} /><span className="font-medium">{variant.label || product.name}</span></CellProduct></Td>
      <Td>{variant.code}</Td><Td />
      <Td><StockPill low={variant.stock <= limit}>{units(variant.stock)}</StockPill></Td>
      <Td right>{money.format(variant.price)}</Td><Td />
    </Tr>));
    return out;
  });

  const cards = visible.length ? <ul className="flex flex-col border-t border-ink/[.08]">{visible.map(product => {
    const multi = product.variants.length > 1;
    const sub = `${multi ? `${product.variants.length} variants` : product.variants[0]?.label || product.condition || ''}${product.detail ? ` · ${product.detail}` : ''}`;
    return <li key={product.id} className="flex items-center gap-2.5 border-b border-ink/[.07] px-3.5 py-2.5 last:border-b-0 active:bg-gold/[.05]">
      <button type="button" onClick={() => onEdit(product)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" aria-label={`Edit ${product.name}`}>
        <Thumb size={38} src={product.imageUrl} name={product.name} accessory={isAccessory(product)} />
        <span className="flex min-w-0 flex-col">
          <b className="truncate text-[12px] font-medium leading-[17px]">{product.name}</b>
          <small className="truncate text-[11px] leading-[15px] text-muted">{sub}</small>
          <small className="truncate text-[10px] leading-[14px] tabular-nums text-[#8b8887]">{product.code}</small>
        </span>
      </button>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <StockPill low={stockState(product, limit) === 'low' || product.stock <= limit}>{product.stock} left</StockPill>
        <b className="text-[11px] font-medium tabular-nums">{product.priceMax > product.price ? 'From ' : ''}{money.format(product.price)}</b>
      </span>
      <span className="flex shrink-0 flex-col gap-1">
        <button className={cx(iconAction, '!size-7')} onClick={() => onEdit(product)} aria-label={`Edit ${product.name}`} title="Edit"><PencilSimple /></button>
        <button className={cx(iconActionDanger, '!size-7')} onClick={() => remove(product)} aria-label={`Remove ${product.name}`} title="Remove"><Trash /></button>
      </span>
    </li>;
  })}</ul> : null;

  return <Page>
    <PageHeader eyebrow="Inventory management" title="Product management" text="Create products, manage pricing, and track barcode or IMEI stock.">
      <button className={btnPrimary} onClick={onAdd} aria-label="Add product" title="Add product"><Plus weight="bold" /> <span className="max-[720px]:hidden">Add product</span></button>
    </PageHeader>
    <KpiGrid cols={3}>
      <Kpi label="Products" value={products.length} note="Active items" icon={<Package />} />
      <Kpi label="Units" value={products.reduce((sum, item) => sum + item.stock, 0)} note="In stock" icon={<Storefront />} />
      <Kpi label="Low stock" value={products.flatMap(item => item.variants).filter(variant => variant.stock <= limit).length} note="To reorder" icon={<Warning />} alert />
    </KpiGrid>
    <Panel title="Product catalogue" text="Scan, search, edit, or add products to the live catalogue." count={`${filtered.length} ${filtered.length === 1 ? 'product' : 'products'}`}>
      <DataTable label="Product catalogue" cards={cards} columns={[{ key: 'product', label: 'Product' }, { key: 'code', label: 'Barcode / IMEI' }, { key: 'type', label: 'Type' }, { key: 'stock', label: 'Stock' }, { key: 'price', label: 'Selling price', align: 'right' }, { key: 'actions', label: 'Actions', align: 'right', width: 96 }]}
        toolbar={<Toolbar>
          <SearchBox value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} onClear={() => { setSearch(''); setPage(1); }} placeholder="Search product, barcode or SKU" />
          <FilterSelect icon={<FunnelSimple />} aria-label="Filter by product type" value={type} onChange={updateFilter(setType)}><option>All types</option>{[...new Set(products.map(product => product.condition))].filter(Boolean).sort().map(item => <option key={item}>{item}</option>)}</FilterSelect>
          <FilterSelect aria-label="Filter by stock" value={stockFilter} onChange={updateFilter(setStockFilter)}><option>All stock</option><option>In stock</option><option>Low stock</option><option>Out of stock</option></FilterSelect>
          <FilterSelect aria-label="Sort products" value={sort} onChange={updateFilter(setSort)}><option value="newest">Newest first</option><option value="name">Name A-Z</option><option value="price-low">Lowest price</option><option value="price-high">Highest price</option><option value="stock-low">Lowest stock</option></FilterSelect>
          {dirty && <ResetButton onClick={reset} />}
        </Toolbar>}
        footer={<Pagination total={filtered.length} page={currentPage} pageCount={pageCount} pageSize={pageSize} onPage={setPage} onPageSize={size => { setPageSize(size); setPage(1); }} />}
        empty={visible.length === 0 ? <Empty icon={<Package size={28} />} title="No products found" text="Add a product or change the current filters." /> : null}>
        {rows}
      </DataTable>
    </Panel>
  </Page>;
}
