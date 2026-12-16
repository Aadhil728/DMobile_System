import NotificationBell from './NotificationBell';
import React from 'react';
import { cx, eyebrow, muted } from '../ui';

/** Page column next to the sidebar. Direct children rise in one after another. */
export function Page({ className = '', children }) {
  return <main className={cx('flex min-w-0 flex-1 flex-col gap-5 px-8 py-7 max-[720px]:px-3.5 max-[720px]:pb-[calc(88px+env(safe-area-inset-bottom))] max-[720px]:pt-[18px]',
    '[&>*]:animate-rise [&>:nth-child(2)]:[animation-delay:.04s] [&>:nth-child(3)]:[animation-delay:.08s] [&>:nth-child(n+4)]:[animation-delay:.12s]', className)}>{children}</main>;
}

export function PageHeader({ eyebrow: kicker, title, text, children }) {
  return <header className="relative flex items-end justify-between gap-5 max-[980px]:items-start max-[720px]:block">
    <div>
      <p className={eyebrow}>{kicker}</p>
      <h1 className="my-[5px] text-[23px] font-bold leading-[30px] tracking-[-.025em] max-[720px]:text-[22px]">{title}</h1>
      {text && <p className={muted}>{text}</p>}
    </div>
    <div className="flex items-center gap-2.5 max-[720px]:contents">
      {children && <div className="flex gap-2.5 max-[720px]:mt-4 max-[720px]:grid max-[720px]:grid-cols-2 max-[430px]:grid-cols-1">{children}</div>}
      <NotificationBell className="max-[720px]:absolute max-[720px]:right-0 max-[720px]:top-0" />
    </div>
  </header>;
}

export function KpiGrid({ cols = 4, className = '', children, ...props }) {
  const grid = { 3: 'grid-cols-3 max-[980px]:grid-cols-2 max-[430px]:grid-cols-1', 4: 'grid-cols-4 max-[980px]:grid-cols-2 max-[430px]:grid-cols-1' }[cols];
  return <section className={cx('grid gap-3', grid, className)} {...props}>{children}</section>;
}

export function Kpi({ label, value, note, icon, alert }) {
  return <article className="flex min-h-[118px] justify-between rounded-[14px] border border-line bg-white p-[17px]">
    <div className="flex flex-col">
      <span className="text-[9px] font-bold uppercase leading-3 tracking-[.06em] text-muted">{label}</span>
      <b className="mb-1 mt-2 text-[19px] font-bold leading-[26px] whitespace-nowrap">{value}</b>
      <small className="text-[11px] text-muted">{note}</small>
    </div>
    <i className={cx('grid size-[38px] shrink-0 place-items-center rounded-lg not-italic [&_svg]:size-4', alert ? 'bg-[#ffdcc3] text-[#904d00]' : 'bg-soft text-ink')}>{icon}</i>
  </article>;
}
