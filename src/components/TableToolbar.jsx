import React from 'react';
import { CaretDown, CaretLeft, CaretRight, MagnifyingGlass, X } from '@phosphor-icons/react';
import { cx } from '../ui';

const control = 'h-9 rounded-[10px] border border-line bg-white text-[13px] text-ink outline-none transition focus-within:border-gold focus-within:bg-white';

export function Toolbar({ children }) {
  return <div className="flex flex-wrap items-center gap-2.5 px-5 pb-3.5 max-[720px]:grid max-[720px]:grid-cols-3 max-[720px]:gap-2 max-[720px]:px-3.5">{children}</div>;
}

export function SearchBox({ value, onChange, onClear, placeholder }) {
  return <div className={cx(control, 'flex min-w-[240px] flex-1 basis-[320px] items-center gap-2 px-3 max-[720px]:col-span-3 max-[720px]:min-w-0 max-[720px]:basis-auto')}>
    <MagnifyingGlass className="size-4 shrink-0 text-muted" />
    <input className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#8b8887]" value={value} onChange={onChange} placeholder={placeholder} />
    {value && <button type="button" onClick={onClear} aria-label="Clear search" className="grid size-5 place-items-center rounded text-muted hover:bg-black/5"><X className="size-3" /></button>}
  </div>;
}

export function FilterSelect({ icon, className = '', children, ...props }) {
  return <div className={cx('relative min-w-0', className)}>
    {icon && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted [&_svg]:size-3.5">{icon}</span>}
    <select className={cx(control, 'w-full appearance-none pr-7 focus:border-gold focus:bg-white', icon ? 'pl-8' : 'pl-3')} {...props}>{children}</select>
    <CaretDown weight="bold" className="pointer-events-none absolute right-2.5 top-1/2 size-3 -translate-y-1/2 text-ink" />
  </div>;
}

export function ResetButton({ onClick }) {
  return <button type="button" onClick={onClick} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-normal text-muted transition hover:bg-soft hover:text-ink"><X className="size-3.5" /> Reset</button>;
}

const pageBtn = 'grid size-8 place-items-center rounded-lg border border-line bg-white text-ink transition hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40';

export function Pagination({ total, page, pageCount, pageSize, onPage, onPageSize, sizes = [5, 10, 20] }) {
  const from = total ? (page - 1) * pageSize + 1 : 0;
  return <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-ink/[.08] px-5 py-3 text-[12px] text-[#6b6665] max-[720px]:px-3.5 max-[720px]:text-[11px]">
    <span>Showing {from}-{Math.min(page * pageSize, total)} of {total}</span>
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 max-[720px]:gap-x-4">
    <div className="flex items-center gap-2"><span className="max-[720px]:hidden">Rows per page</span>
      <select aria-label="Rows per page" value={pageSize} onChange={event => onPageSize(Number(event.target.value))} className="h-8 rounded-lg border border-line bg-white px-2 text-[12px] text-ink outline-none focus:border-gold">{sizes.map(size => <option key={size} value={size}>{size}</option>)}</select>
    </div>
    <div className="flex items-center gap-2.5">
      <button className={pageBtn} disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><CaretLeft /></button>
      <span><span className="max-[720px]:hidden">Page </span><b className="font-normal text-ink">{page}</b><span className="max-[720px]:hidden"> of </span><span className="min-[721px]:hidden"> / </span>{pageCount}</span>
      <button className={pageBtn} disabled={page === pageCount} onClick={() => onPage(page + 1)} aria-label="Next page"><CaretRight /></button>
    </div>
    </div>
  </div>;
}
