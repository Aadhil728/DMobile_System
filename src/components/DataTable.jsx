import React from 'react';
import { cx } from '../ui';

/** Card that wraps a table with a heading row. */
export function Panel({ title, text, count, children }) {
  return <section className="overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-[0_1px_2px_rgba(17,19,21,.04),0_8px_24px_-12px_rgba(17,19,21,.08)]">
    {title && <div className="flex items-center justify-between gap-5 px-5 pb-3.5 pt-5 max-[980px]:items-start max-[720px]:gap-3 max-[720px]:px-3.5 max-[720px]:pb-3 max-[720px]:pt-3.5">
      <div><h2 className="text-[16px] font-bold leading-[22px] tracking-[-.015em]">{title}</h2>{text && <p className="text-[12px] leading-[18px] text-muted">{text}</p>}</div>
      {count != null && <span className="shrink-0 whitespace-nowrap rounded-full border border-line bg-soft px-2.5 py-[3px] text-[11px] font-normal">{count}</span>}
    </div>}
    {children}
  </section>;
}

export default function DataTable({ columns, children, toolbar, footer, empty, minWidth = 860, label, cards }) {
  return <div className="w-full min-w-0" role="region" aria-label={label}>
    {toolbar}
    <div className={cx('overflow-auto', cards !== undefined && 'max-[720px]:hidden')}>
      <table className="w-full border-separate border-spacing-0" style={{ minWidth }}>
        <thead><tr>{columns.map(column => <th key={column.key} style={column.width ? { width: column.width } : undefined}
          className={cx('sticky top-0 z-[2] whitespace-nowrap border-b border-ink/10 bg-white/80 px-4 py-[11px] text-[10.5px] font-medium leading-4 text-[#6b6665] backdrop-blur-[14px] backdrop-saturate-[1.8] first:pl-5 last:pr-5 max-[720px]:px-3', column.align === 'right' ? 'text-right' : 'text-left')}>{column.label}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
      {empty}
    </div>
    {cards !== undefined && <div className="min-[721px]:hidden">{cards}{empty}</div>}
    {footer}
  </div>;
}

/** Table row. `open` = expanded parent, `nested` = child row, `total` = summary row. */
export function Tr({ open, nested, total, className = '', ...props }) {
  return <tr className={cx('group', open && '[&>td]:bg-gold/[.04]', nested && '[&>td]:bg-[#fbf9f8]', total && '[&>td]:bg-[#fbf9f8] [&>td]:font-normal [&>td]:shadow-[inset_0_1px_0_rgba(17,19,21,.1)]', className)} {...props} />;
}

export function Td({ right, className = '', ...props }) {
  return <td className={cx('px-4 py-[13px] align-middle text-[12px] leading-[18px] text-ink shadow-[inset_0_-1px_0_rgba(17,19,21,.07)] transition-colors first:pl-5 last:pr-5 group-last:shadow-none group-hover:bg-gold/[.05] group-hover:first:rounded-l-[10px] group-hover:last:rounded-r-[10px] max-[720px]:px-3 max-[720px]:text-[11.5px]', right && 'text-right font-medium', className)} {...props} />;
}

/** Strong first line, quiet second line. */
export function CellCopy({ title, sub, className = '' }) {
  return <span className={cx('flex min-w-0 flex-col', className)}><b className="font-normal">{title}</b>{sub != null && sub !== '' && <small className="mt-0.5 text-[10.5px] leading-4 text-[#7a7573]">{sub}</small>}</span>;
}

export const CellProduct = ({ className = '', ...props }) => <div className={cx('flex min-w-0 items-center gap-2.5', className)} {...props} />;
export const RowActions = ({ className = '', ...props }) => <div className={cx('inline-flex items-center justify-end gap-1.5', className)} {...props} />;

export function StockPill({ low, children }) {
  return <span className={cx('inline-flex rounded-full px-[9px] py-1 text-[9.5px] font-semibold uppercase tracking-[.04em]', low ? 'bg-[#ffdcc3]/50 text-[#633000]' : 'bg-[#c5ffc8]/50 text-[#004418]')}>{children}</span>;
}

export function Empty({ icon, title, text }) {
  return <div className="flex min-h-[170px] flex-col items-center justify-center gap-[7px] p-5 text-center text-muted">{icon}<b className="text-ink">{title}</b><span>{text}</span></div>;
}
