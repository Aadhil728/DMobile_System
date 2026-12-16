import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../ui';
import { CalendarBlank, CaretLeft, CaretRight } from '@phosphor-icons/react';

const pad = n => String(n).padStart(2, '0');
const toISO = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parseISO = value => {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
const formatDate = date => date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const POPOVER_HEIGHT = 330;
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * Reusable date picker. `value`, `min` and `max` are ISO strings (YYYY-MM-DD).
 * `onChange` is called like a native input: onChange({ target: { value } }, value).
 */
export default function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder = 'Select date',
  ariaLabel,
  required = false,
  disabled = false,
  className = '',
}) {
  const rootRef = useRef(null);
  const popoverRef = useRef(null);
  const selected = parseISO(value);
  const minDate = parseISO(min);
  const maxDate = parseISO(max);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const [view, setView] = useState(() => selected || new Date());
  const todayISO = toISO(new Date());

  useEffect(() => {
    if (!open) return;
    const outside = event => {
      if (!rootRef.current?.contains(event.target) && !popoverRef.current?.contains(event.target)) setOpen(false);
    };
    const scroll = event => { if (!popoverRef.current?.contains(event.target)) setOpen(false); };
    const close = () => setOpen(false);
    document.addEventListener('pointerdown', outside);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const days = useMemo(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day;
    });
  }, [view]);

  const toggle = () => {
    if (disabled) return;
    if (!open) {
      setView(selected || new Date());
      const rect = rootRef.current.getBoundingClientRect();
      const width = Math.min(272, window.innerWidth - 16);
      const up = window.innerHeight - rect.bottom < POPOVER_HEIGHT + 8 && rect.top > POPOVER_HEIGHT + 8;
      setPosition({
        width,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
        top: up ? rect.top - POPOVER_HEIGHT - 6 : rect.bottom + 6,
      });
    }
    setOpen(current => !current);
  };

  const emit = next => onChange?.({ target: { value: next } }, next);
  const choose = day => { emit(toISO(day)); setOpen(false); };
  const shiftMonth = delta => setView(current => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  const isDisabled = day => (minDate && day < minDate) || (maxDate && day > maxDate);
  const todayDisabled = isDisabled(parseISO(todayISO));

  return <div
    ref={rootRef}
    className={cx('relative font-normal text-ink', className || 'w-full')}
    onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}
  >
    <button type="button" className={cx('flex h-[34px] w-full items-center gap-2 rounded-lg border px-2.5 text-left text-[12px] font-normal text-ink transition disabled:opacity-60', open ? 'border-gold bg-white' : 'border-line bg-white hover:border-[#aaa6a4] hover:bg-white')} onClick={toggle} aria-label={ariaLabel} aria-haspopup="dialog" aria-expanded={open} disabled={disabled}>
      <CalendarBlank className={cx('size-4 shrink-0', open ? 'text-gold' : 'text-muted')} />
      <span className={selected ? '' : 'text-[#8b8887]'}>{selected ? formatDate(selected) : placeholder}</span>
    </button>
    {/* Hidden input lets the browser's native `required` validation work inside forms. */}
    <input className="pointer-events-none absolute bottom-0 left-0 h-px w-full border-0 p-0 opacity-0" tabIndex={-1} aria-hidden="true" required={required} value={value || ''} onChange={() => {}} />
    {open && position && createPortal(<div ref={popoverRef} className="fixed z-[100] origin-top-left animate-pop rounded-xl border border-[#cbc7c5] bg-white p-3 shadow-pop" style={position} role="dialog" aria-label={ariaLabel || 'Choose date'}>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="grid size-7 place-items-center rounded-[7px] border border-line bg-white text-ink hover:bg-soft" onClick={() => shiftMonth(-1)} aria-label="Previous month"><CaretLeft weight="bold" /></button>
        <b className="text-[12px] font-normal">{view.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b>
        <button type="button" className="grid size-7 place-items-center rounded-[7px] border border-line bg-white text-ink hover:bg-soft" onClick={() => shiftMonth(1)} aria-label="Next month"><CaretRight weight="bold" /></button>
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {WEEKDAYS.map(day => <span className="py-[5px] text-center text-[9px] font-normal uppercase tracking-[.04em] text-muted" key={day}>{day}</span>)}
        {days.map(day => {
          const iso = toISO(day);
          const classes = cx('relative aspect-square rounded-lg text-[11px] transition disabled:cursor-not-allowed disabled:text-[#d2cfce]',
            iso === value ? 'bg-ink font-normal text-white' : iso === todayISO ? 'bg-gold-soft font-bold text-gold-dark' : day.getMonth() !== view.getMonth() ? 'text-[#b3b0af] hover:bg-[#f5f1ee]' : 'text-ink hover:bg-[#f5f1ee] disabled:hover:bg-transparent');
          return <button type="button" key={iso} className={classes} disabled={isDisabled(day)} aria-pressed={iso === value} aria-label={formatDate(day)} onClick={() => choose(day)}>{day.getDate()}</button>;
        })}
      </div>
      <div className="mt-2 flex justify-between border-t border-line pt-2 [&>button]:rounded-md [&>button]:px-1.5 [&>button]:py-1 [&>button]:text-[11px] [&>button]:font-normal [&>button]:text-gold-dark hover:[&>button:not(:disabled)]:bg-soft [&>button:disabled]:cursor-not-allowed [&>button:disabled]:text-[#b3b0af]">
        <button type="button" onClick={() => emit('')} disabled={!value || required}>Clear</button>
        <button type="button" onClick={() => choose(new Date())} disabled={todayDisabled}>Today</button>
      </div>
    </div>, document.body)}
  </div>;
}
