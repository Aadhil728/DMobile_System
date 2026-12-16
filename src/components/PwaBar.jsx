import React from 'react';
import { ArrowsClockwise, WifiSlash } from '@phosphor-icons/react';
import { usePwa } from '../utils/pwa';

/** Thin bars at the very top: offline warning and "new version" prompt. */
export default function PwaBar() {
  const { online, updateReady, applyUpdate } = usePwa();
  if (online && !updateReady) return null;
  return <div className="sticky top-0 z-[65] flex flex-col pt-[env(safe-area-inset-top)] print:hidden" role="status" aria-live="polite">
    {!online && <div className="flex items-center justify-center gap-2 bg-[#633000] px-3 py-2 text-center text-[12px] text-white"><WifiSlash size={15} className="shrink-0" /> You are offline. Sales and changes need a connection, so they are paused until you are back online.</div>}
    {updateReady && <div className="flex items-center justify-center gap-3 bg-ink px-3 py-2 text-[12px] text-white">A new version of DMobile is ready.
      <button type="button" onClick={applyUpdate} className="inline-flex h-7 items-center gap-1.5 rounded-md bg-gold px-3 text-[12px] font-medium text-[#1a1200] transition active:scale-95"><ArrowsClockwise size={14} /> Update now</button></div>}
  </div>;
}
