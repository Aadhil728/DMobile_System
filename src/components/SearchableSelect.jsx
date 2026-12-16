import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CaretDown, Check, MagnifyingGlass, X } from '@phosphor-icons/react';
import { cx } from '../ui';

const normalize = option => typeof option === 'object'
  ? { value: option.value, label: option.label ?? String(option.value), disabled: Boolean(option.disabled) }
  : { value: option, label: String(option), disabled: false };

export default function SearchableSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  searchPlaceholder = 'Search options...',
  ariaLabel,
  disabled = false,
  required = false,
  compact = false,
  tone = 'soft',
  allowCustom = false,
  className = '',
}) {
  const rootRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const normalized = useMemo(() => options.map(normalize), [options]);
  const selected = normalized.find(option => String(option.value) === String(value)) || (allowCustom && value ? { value, label: String(value) } : undefined);
  const term = query.trim();
  const filtered = normalized.filter(option => option.label.toLowerCase().includes(term.toLowerCase()));
  // allowCustom: typing something that isn't in the list offers to use it as-is
  if (allowCustom && term && !normalized.some(option => option.label.toLowerCase() === term.toLowerCase())) filtered.push({ value: term, label: `Use "${term}"`, disabled: false });

  useEffect(() => {
    const close = event => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(Math.max(0, normalized.findIndex(option => String(option.value) === String(value))));
    if (!window.matchMedia?.('(pointer: coarse)').matches) window.requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]);

  const choose = option => {
    if (option.disabled) return;
    onChange?.({ target: { value: option.value } }, option.value);
    setOpen(false);
    setQuery('');
  };

  const keyDown = event => {
    if (!open && ['Enter', ' ', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (event.key === 'Escape') { setOpen(false); return; }
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex(index => Math.min(index + 1, filtered.length - 1)); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex(index => Math.max(index - 1, 0)); }
    if (event.key === 'Enter' && filtered[activeIndex]) { event.preventDefault(); choose(filtered[activeIndex]); }
  };

  const triggerTone = compact ? 'h-8 border-transparent bg-transparent px-[7px]' : tone === 'white' ? 'h-[34px] border-line bg-white px-2.5 hover:border-[#aaa6a4]' : 'h-[34px] border-line bg-white px-2.5 hover:border-[#aaa6a4] hover:bg-white';
  return <div ref={rootRef} className={cx('relative w-full font-normal text-ink', disabled && 'pointer-events-none opacity-55', className)} onKeyDown={keyDown}>
    <button type="button" className={cx('flex w-full items-center justify-between gap-3 rounded-lg border text-left text-[12px] text-ink transition [@media(pointer:coarse)]:text-[16px]', triggerTone, open && '!border-gold !bg-white')} onClick={() => !disabled && setOpen(current => !current)} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} aria-required={required} disabled={disabled}>
      <span className={cx('truncate', !selected && 'text-[#858181]')}>{selected?.label || placeholder}</span>
      <CaretDown weight="bold" className={cx('size-3.5 shrink-0 transition-transform duration-150', open && 'rotate-180')} />
    </button>
    {open && <div className={cx('absolute inset-x-0 z-[120] min-w-[190px] animate-pop rounded-[10px] border border-[#cbc7c5] bg-white p-[7px] shadow-pop', compact ? 'top-[calc(100%+4px)]' : 'top-[calc(100%+6px)]')}>
      <div className="mb-1.5 flex h-8 items-center gap-[7px] rounded-[7px] border border-line bg-white px-[9px] transition focus-within:border-gold focus-within:bg-white">
        <MagnifyingGlass className="size-3.5 shrink-0 text-muted" />
        <input ref={searchRef} className="h-full w-full min-w-0 bg-transparent text-[11.5px] outline-none" value={query} onChange={event => { setQuery(event.target.value); setActiveIndex(0); }} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
        {query && <button type="button" className="grid place-items-center p-0.5 text-muted" onClick={() => setQuery('')} aria-label="Clear search"><X className="size-[13px]" /></button>}
      </div>
      <div className="max-h-[210px] origin-top overflow-auto p-px" role="listbox" aria-label={ariaLabel}>
        {filtered.length ? filtered.map((option, index) => {
          const isSelected = String(option.value) === String(value);
          return <button type="button" role="option" aria-selected={isSelected} disabled={option.disabled} key={`${option.value}-${index}`}
            className={cx('flex min-h-[34px] w-full items-center justify-between gap-2.5 rounded-md px-[9px] py-[7px] text-left text-[11.5px] [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:text-[16px] disabled:cursor-not-allowed disabled:opacity-40', isSelected ? 'bg-gold-soft font-normal text-ink' : 'font-normal text-[#333]', index === activeIndex && !isSelected && 'bg-[#f5f1ee]')}
            onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(option)}>
            <span>{option.label}</span>{isSelected && <Check weight="bold" className="size-3.5 shrink-0 text-gold" />}
          </button>;
        }) : <div className="px-2.5 py-4 text-center text-[11px] text-muted">No matching options</div>}
      </div>
    </div>}
  </div>;
}
