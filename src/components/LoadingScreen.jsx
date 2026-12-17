import React from 'react';
import { ArrowClockwise, Warning } from '@phosphor-icons/react';
import { btnPrimary, cx } from '../ui';

const Backdrop = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    <div className="absolute left-1/2 top-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(202,138,4,.10),transparent_64%)]" />
    <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(#d7d4d3_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
  </div>
);

/** Full-page branded loading state used while the session is checked and store data loads. */
export function LoadingScreen({ message = 'Loading your store data…' }) {
  return (
    <main className="relative flex min-h-dvh min-w-0 flex-1 flex-col items-center justify-center overflow-hidden bg-paper px-6 text-center">
      <Backdrop />
      <div role="status" aria-live="polite" className="relative flex animate-rise flex-col items-center gap-5">
        <div className="relative">
          <span aria-hidden="true" className="absolute -inset-2.5 rounded-[28px] border border-gold/30 animate-loading-halo" />
          <span className="relative grid size-[78px] place-items-center overflow-hidden rounded-[24px] border border-line bg-white shadow-[0_16px_38px_rgba(17,19,21,.13)]">
            <img src="/logo.jpeg" alt="" draggable="false" className="size-full object-contain p-2.5" />
          </span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <p className="text-[20px] font-bold leading-[26px] tracking-[-.02em] text-ink">DMobile</p>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-gold-dark">POS &amp; Stock</p>
        </div>
        <div className="mt-0.5 flex flex-col items-center gap-3">
          <span aria-hidden="true" className="relative block h-[4px] w-[168px] overflow-hidden rounded-full bg-[#ebe7e4]">
            <span className="absolute inset-y-0 left-0 w-[20%] rounded-full bg-gold shadow-[0_0_8px_rgba(202,138,4,.5)] animate-loading-bar" />
          </span>
          <p className="text-[12px] text-muted">{message}</p>
        </div>
      </div>
    </main>
  );
}

/** Full-page error state with a Retry action. `detail` shows the server's message when it is useful. */
export function LoadError({ title = 'Could not load data', message, detail, onRetry, retryLabel = 'Retry' }) {
  return (
    <main className="relative flex min-h-dvh min-w-0 flex-1 flex-col items-center justify-center overflow-hidden bg-paper px-6 text-center">
      <Backdrop />
      <div role="alert" className="relative flex w-full max-w-[360px] animate-rise flex-col items-center gap-3">
        <span className="grid size-[52px] place-items-center rounded-2xl bg-gold-soft text-gold-dark">
          <Warning size={26} weight="duotone" aria-hidden="true" />
        </span>
        <div className="flex flex-col items-center gap-1.5">
          <h1 className="text-[18px] font-bold leading-6 tracking-[-.015em] text-ink">{title}</h1>
          <p className="text-[12px] leading-[19px] text-muted">{message || 'The store data could not be loaded. Check your connection and try again.'}</p>
          {detail && <p className="mt-1 w-full break-words rounded-lg border border-line bg-soft px-3 py-2 text-[11px] leading-[17px] text-muted">{detail}</p>}
        </div>
        <button type="button" onClick={onRetry} className={cx(btnPrimary, 'mt-1 min-h-[40px] px-5')}>
          <ArrowClockwise size={15} weight="bold" aria-hidden="true" />{retryLabel}
        </button>
      </div>
    </main>
  );
}
