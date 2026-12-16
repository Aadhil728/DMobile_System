import React from 'react';
import { ArrowDownRight, ArrowUpRight } from '@phosphor-icons/react';
import { cx, muted } from '../ui';

export function StatGrid({ className = '', ...props }) {
  return <section className={cx('grid grid-cols-4 gap-3 max-[1180px]:grid-cols-2 max-[720px]:gap-2', className)} {...props} />;
}

export function StatCard({ label, value, note, icon, delta, warn, valueClass = 'text-[21px]' }) {
  return <article className={cx('relative flex flex-col gap-2 overflow-hidden rounded-[14px] border border-line bg-white px-[18px] py-4 max-[720px]:gap-1 max-[720px]:rounded-xl max-[720px]:px-3 max-[720px]:py-2.5 transition duration-200 hover:-translate-y-px hover:shadow-[0_10px_28px_rgba(31,27,24,.08)]', warn && "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-[#e8833a] before:content-['']")}>
    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[.06em] text-muted"><span>{label}</span><i className="grid size-8 place-items-center max-[720px]:hidden rounded-lg bg-soft not-italic text-ink [&_svg]:size-4">{icon}</i></div>
    <b className={cx('whitespace-nowrap font-bold tracking-[-.5px] max-[720px]:!text-[15px]', valueClass)}>{value}</b>
    <div className="flex items-center gap-2 text-[11px] text-muted max-[720px]:text-[10px]">{delta}<small>{note}</small></div>
  </article>;
}

export function Delta({ current, previous, className = '' }) {
  const pill = 'inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-[3px] text-[10.5px] font-bold [&_svg]:size-3';
  if (!previous) return <span className={cx(pill, 'bg-soft text-muted', className)}>New</span>;
  const change = (current - previous) / previous * 100;
  const up = change >= 0;
  return <span className={cx(pill, up ? 'bg-[#d8f7de] text-[#0b6b2e]' : 'bg-[#ffe1d6] text-[#9b3a12]', className)}>{up ? <ArrowUpRight weight="bold" /> : <ArrowDownRight weight="bold" />}{Math.abs(change).toFixed(1)}%</span>;
}

export function Card({ className = '', ...props }) {
  return <article className={cx('flex min-w-0 flex-col gap-3.5 rounded-[14px] border border-line bg-white p-[18px] transition-shadow duration-200', className)} {...props} />;
}

export function CardHead({ title, text, children }) {
  return <div className="flex items-start justify-between gap-3 max-[520px]:flex-col">
    <div><h2 className="mb-[3px] text-[14px] font-bold">{title}</h2>{text && <p className={cx(muted, '!text-[11px]')}>{text}</p>}</div>
    {children}
  </div>;
}

export function LinkButton({ className = '', ...props }) {
  return <button className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[11.5px] font-bold text-gold-dark transition hover:bg-soft', className)} {...props} />;
}

export function Bar({ width, color = 'var(--color-ink)', className = '' }) {
  return <div className={cx('h-2 overflow-hidden rounded-full bg-[#f0eeed]', className)}><i className="block h-full rounded-full transition-[width] duration-[400ms] ease-out" style={{ width, background: color }} /></div>;
}

export function Segmented({ options, value, onChange, label, wide }) {
  return <div className="flex overflow-hidden rounded-lg border border-line" role="group" aria-label={label}>
    {options.map(option => <button key={option.value} className={cx('h-[30px] text-[12px] transition', wide ? 'px-3.5 font-normal' : 'w-8 font-bold', value === option.value ? 'bg-ink text-white' : 'bg-white hover:bg-soft')} onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>;
}

export function LegendList({ items }) {
  return <ul className="flex min-w-[130px] flex-col gap-2.5">
    {items.map(item => <li key={item.label} className="flex items-center gap-2 text-[12px]"><i className="size-2.5 shrink-0 rounded-[3px]" style={{ background: item.color }} /><span className="flex-1 text-[#555]">{item.label}</span><b className="font-normal">{item.value}</b></li>)}
  </ul>;
}

export function MethodIcon({ method, children }) {
  const tone = { Card: 'bg-[#ececec] text-ink', Cash: 'bg-[#fff0c8] text-gold-dark', Split: 'bg-[#dce9ff] text-[#174978]' }[method];
  return <i className={cx('grid size-[34px] shrink-0 place-items-center rounded-[9px] not-italic [&_svg]:size-[17px]', tone)}>{children}</i>;
}

export function ActivityList({ children }) {
  return <ul className="flex flex-col [&>li]:flex [&>li]:items-center [&>li]:gap-3 [&>li]:border-t [&>li]:border-[#efecec] [&>li]:py-2.5 [&>li:first-child]:border-t-0 [&>li:first-child]:pt-0">{children}</ul>;
}
