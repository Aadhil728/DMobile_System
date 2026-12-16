import NotificationBell from './NotificationBell';
import React from 'react';
import { cx, eyebrow, muted } from '../ui';

/** Page column next to the sidebar. Direct children rise in one after another. */
export function Page({ className = '', children }) {
  return <main className={cx('flex min-w-0 flex-1 flex-col gap-5 px-8 py-7 max-[720px]:px-3.5 max-[720px]:pb-[calc(88px+env(safe-area-inset-bottom))] max-[720px]:pt-[18px]',
    '[&>*]:animate-rise [&>:nth-child(2)]:[animation-delay:.04s] [&>:nth-child(3)]:[animation-delay:.08s] [&>:nth-child(n+4)]:[animation-delay:.12s]', className)}>{children}</main>;
}

export function PageHeader({ eyebrow: kicker, title, text, children }) {
  return <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-1.5 max-[980px]:items-start max-[720px]:gap-x-3">
    <div className="min-w-0 flex-1">
      <p className={eyebrow}>{kicker}</p>
      <h1 className="my-[5px] text-[23px] font-bold leading-[30px] tracking-[-.025em] max-[720px]:my-0.5 max-[720px]:text-[20px] max-[720px]:leading-[26px]">{title}</h1>
      {text && <p className={cx(muted, 'max-[720px]:hidden')}>{text}</p>}
    </div>
    <div className="flex shrink-0 items-center gap-2.5 max-[720px]:gap-2 max-[720px]:pt-1">
      {children && <div className="flex flex-wrap justify-end gap-2.5 max-[720px]:gap-2 max-[720px]:[&>*]:!min-h-0 max-[720px]:[&>*]:!rounded-full max-[720px]:[&>*]:!px-3 max-[720px]:[&>*]:!py-[7px]">{children}</div>}
      <NotificationBell />
    </div>
    {text && <p className={cx(muted, 'hidden w-full max-[720px]:block max-[720px]:text-[11.5px] max-[720px]:leading-[17px]')}>{text}</p>}
  </header>;
}

export function KpiGrid({ cols = 4, className = '', children, ...props }) {
  const grid = { 3: 'grid-cols-3 max-[720px]:gap-2', 4: 'grid-cols-4 max-[980px]:grid-cols-2 max-[720px]:gap-2' }[cols];
  return <section className={cx('grid gap-3', grid, className)} {...props}>{children}</section>;
}

export function Kpi({ label, value, note, icon, alert }) {
  return <article className="flex min-h-[118px] justify-between rounded-[14px] border border-line bg-white p-[17px] max-[720px]:min-h-0 max-[720px]:rounded-xl max-[720px]:p-3">
    <div className="flex flex-col">
      <span className="text-[9px] font-bold uppercase leading-3 tracking-[.06em] text-muted max-[720px]:text-[8.5px]">{label}</span>
      <b className="mb-1 mt-2 text-[19px] font-bold leading-[26px] whitespace-nowrap max-[720px]:mt-1.5 max-[720px]:text-[16px] max-[720px]:leading-[22px]">{value}</b>
      <small className="text-[11px] text-muted max-[720px]:text-[10px] max-[720px]:leading-[14px]">{note}</small>
    </div>
    <i className={cx('grid size-[38px] shrink-0 max-[720px]:hidden place-items-center rounded-lg not-italic [&_svg]:size-4', alert ? 'bg-[#ffdcc3] text-[#904d00]' : 'bg-soft text-ink')}>{icon}</i>
  </article>;
}
